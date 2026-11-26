// Bridges incoming ServerMessages to GameState mutations and provides
// outbound helpers for all client actions (move, attack, chat, etc.).
//
// ServerAdapter owns the protocol layer: nothing outside this module should
// call ws.send() directly.

import type { Direction, ChatChannel, NetworkEntity } from '@shared/types/network.js';
import type { EntityType } from '@shared/types/game.js';
import type { TileType } from '@shared/types/world.js';
import type { GameState } from '@client/state/game-state.js';
import { WsClient } from './ws-client.js';

// ---------------------------------------------------------------------------
// Chat message record
// ---------------------------------------------------------------------------

export interface ChatMessage {
  channel: ChatChannel;
  sender: string;
  message: string;
  timestamp: number;
}

/** Maximum number of chat messages retained in the buffer. */
const CHAT_BUFFER_MAX = 200;

// ---------------------------------------------------------------------------
// Damage flash callback type
// ---------------------------------------------------------------------------

/** Optional hook called whenever a 'damage' event arrives for any entity. */
export type DamageCallback = (targetId: string, amount: number) => void;

/** Optional hook called when the local player dies. */
export type DeathCallback = (entityId: string) => void;

// ---------------------------------------------------------------------------
// ServerAdapter
// ---------------------------------------------------------------------------

export class ServerAdapter {
  /** Resolved once 'welcome' is received. Set by connect(). */
  private welcomeResolve:
    | ((value: { playerId: string; worldSeed: number }) => void)
    | null = null;

  /** Rejected if connection fails before 'welcome'. */
  private welcomeReject: ((reason: Error) => void) | null = null;

  /** Chat history ring-buffer. */
  readonly chatMessages: ChatMessage[] = [];

  /** Optional consumer-provided hooks. */
  onDamage: DamageCallback | null = null;
  onDeath: DeathCallback | null = null;

  /**
   * @param ws   Live WsClient instance (must NOT be connected yet when passed in).
   * @param state Central game state to mutate on incoming messages.
   */
  constructor(
    private readonly ws: WsClient,
    private readonly state: GameState,
  ) {
    this.setupHandlers();
  }

  // ---------------------------------------------------------------------------
  // Outbound helpers
  // ---------------------------------------------------------------------------

  /**
   * Send a 'join' message and wait for the server's 'welcome' response.
   * Resolves with the player's server-assigned id and the world seed.
   * Rejects if the socket emits an 'error' message before 'welcome' arrives.
   */
  connect(playerName: string): Promise<{ playerId: string; worldSeed: number }> {
    return new Promise<{ playerId: string; worldSeed: number }>(
      (resolve, reject) => {
        this.welcomeResolve = resolve;
        this.welcomeReject = reject;
        this.ws.send({ type: 'join', payload: { name: playerName } });
      },
    );
  }

  /**
   * Send a 'move' message.  In Phase 1 the server is authoritative; the
   * position update will arrive in the next 'entities_update' frame.
   */
  sendMove(direction: Direction): void {
    this.ws.send({ type: 'move', payload: { direction } });
  }

  /**
   * Request an attack on the given entity.
   */
  sendAttack(targetId: string): void {
    this.ws.send({ type: 'attack', payload: { targetId } });
  }

  /**
   * Send a chat message on the given channel.
   * For 'whisper' channel, provide the targetId of the recipient.
   */
  sendChat(channel: ChatChannel, message: string, targetId?: string): void {
    this.ws.send({ type: 'chat', payload: { channel, message, targetId } });
  }

  /**
   * Request interaction with the given entity (NPC dialogue, loot pickup, etc.).
   */
  sendInteract(targetId: string): void {
    this.ws.send({ type: 'interact', payload: { targetId } });
  }

  // ---------------------------------------------------------------------------
  // Incoming message handlers
  // ---------------------------------------------------------------------------

  private setupHandlers(): void {
    // ---- welcome ------------------------------------------------------------
    this.ws.on('welcome', (payload) => {
      const { playerId, worldSeed } = payload;
      console.log(
        `[ServerAdapter] Welcome! playerId=${playerId} worldSeed=${worldSeed}`,
      );

      // Bootstrap the local player in state using the server-assigned id.
      // Actual position/sprite arrive in the first entities_update.
      if (!this.state.localPlayer) {
        this.state.localPlayer = {
          id: playerId,
          name: '',           // Will be populated from entities_update
          position: { x: 0, y: 0 },
          prevPosition: { x: 0, y: 0 },
          health: 100,
          maxHealth: 100,
          level: 1,
          xp: 0,
          gold: 0,
          sprite: { char: '@', color: '#ffffff' },
        };
      } else {
        this.state.localPlayer.id = playerId;
      }

      if (this.welcomeResolve) {
        this.welcomeResolve({ playerId, worldSeed });
        this.welcomeResolve = null;
        this.welcomeReject = null;
      }
    });

    // ---- world_chunk --------------------------------------------------------
    this.ws.on('world_chunk', (payload) => {
      const { chunkX, chunkY, tiles } = payload;
      // The server sends tile indices as plain numbers matching the TileType enum.
      this.state.setChunk({
        chunkX,
        chunkY,
        tiles: tiles as TileType[][],
      });
    });

    // ---- entities_update ----------------------------------------------------
    this.ws.on('entities_update', (payload) => {
      const { entities } = payload;
      const localPlayer = this.state.localPlayer;

      for (const net of entities) {
        this.applyNetworkEntity(net);

        // If this entity is the local player, sync the LocalPlayer record too.
        if (localPlayer && net.id === localPlayer.id) {
          localPlayer.prevPosition = { ...localPlayer.position };
          localPlayer.position = { ...net.position };
          if (net.health !== undefined) localPlayer.health = net.health;
          if (net.maxHealth !== undefined) localPlayer.maxHealth = net.maxHealth;
          if (net.name !== undefined) localPlayer.name = net.name;
          if (net.sprite) localPlayer.sprite = net.sprite;
        }
      }
    });

    // ---- chat_message -------------------------------------------------------
    this.ws.on('chat_message', (payload) => {
      const record: ChatMessage = {
        channel: payload.channel,
        sender: payload.sender,
        message: payload.message,
        timestamp: Date.now(),
      };
      this.chatMessages.push(record);
      // Trim the buffer to avoid unbounded growth.
      if (this.chatMessages.length > CHAT_BUFFER_MAX) {
        this.chatMessages.splice(0, this.chatMessages.length - CHAT_BUFFER_MAX);
      }
    });

    // ---- damage -------------------------------------------------------------
    this.ws.on('damage', (payload) => {
      const { targetId, amount } = payload;
      // Update entity health in state if we have it.
      const entity = this.state.entities.get(targetId);
      if (entity && entity.health !== undefined) {
        entity.health = Math.max(0, entity.health - amount);
      }
      // Sync local player too.
      const lp = this.state.localPlayer;
      if (lp && lp.id === targetId) {
        lp.health = Math.max(0, lp.health - amount);
      }
      // Notify consumer (renderer can show damage numbers/flash).
      if (this.onDamage) {
        this.onDamage(targetId, amount);
      }
    });

    // ---- death --------------------------------------------------------------
    this.ws.on('death', (payload) => {
      const { entityId } = payload;
      console.log(`[ServerAdapter] Entity died: ${entityId}`);

      // If it's not the local player, remove them from the entity map.
      const lp = this.state.localPlayer;
      if (!lp || entityId !== lp.id) {
        this.state.removeEntity(entityId);
      }
      // Always notify consumer so the UI can display a respawn overlay.
      if (this.onDeath) {
        this.onDeath(entityId);
      }
    });

    // ---- spawn --------------------------------------------------------------
    this.ws.on('spawn', (payload) => {
      this.applyNetworkEntity(payload.entity);
    });

    // ---- despawn ------------------------------------------------------------
    this.ws.on('despawn', (payload) => {
      this.state.removeEntity(payload.entityId);
    });

    // ---- pong ---------------------------------------------------------------
    this.ws.on('pong', (_payload) => {
      // The WsClient itself tracks pingSentAt; delegate RTT recording to it.
      this.ws.recordPong();
    });

    // ---- error --------------------------------------------------------------
    this.ws.on('error', (payload) => {
      console.error(
        `[ServerAdapter] Server error [${payload.code}]: ${payload.message}`,
      );

      // Reject any in-flight connect() promise so the caller can handle it.
      if (this.welcomeReject) {
        this.welcomeReject(
          new Error(`Server error during connect: [${payload.code}] ${payload.message}`),
        );
        this.welcomeResolve = null;
        this.welcomeReject = null;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /**
   * Write a NetworkEntity into the GameState entity map.
   * Guards against unknown entity type strings by falling back to 'npc'.
   */
  private applyNetworkEntity(net: NetworkEntity): void {
    const knownTypes = new Set<string>(['player', 'monster', 'npc', 'item', 'structure']);
    const entityType: EntityType = knownTypes.has(net.type)
      ? (net.type as EntityType)
      : 'npc';

    this.state.updateEntity(
      net.id,
      entityType,
      net.position,
      net.sprite,
      net.name,
      net.health,
      net.maxHealth,
    );
  }
}
