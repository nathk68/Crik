/**
 * GameServer: the main orchestrator that ties together networking, ECS,
 * world management, and all game systems.
 *
 * The game loop runs at a fixed 20 ticks/second. Each tick processes
 * systems in a deterministic order, then flushes buffered network messages.
 */

import http from 'node:http';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

import type { ClientMessage } from '../shared/types/network.js';
import { GAME, NETWORK, WORLD } from '../shared/constants/index.js';

import { WorldManager } from './world/world-manager.js';
import { EntityManager } from './entities/entity-manager.js';
import { ConnectionManager } from './network/connection-manager.js';

import { InputSystem } from './systems/input-system.js';
import { MovementSystem } from './systems/movement-system.js';
import { CombatSystem } from './systems/combat-system.js';
import { AISystem } from './systems/ai-system.js';
import { NetworkSyncSystem } from './systems/network-sync-system.js';
import { SpawnSystem } from './systems/spawn-system.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TICK_INTERVAL_MS = 1000 / GAME.TICK_RATE; // 50 ms

// ---------------------------------------------------------------------------
// GameServer
// ---------------------------------------------------------------------------

export class GameServer {
  private readonly worldManager: WorldManager;
  private readonly entityManager: EntityManager;
  private readonly connectionManager: ConnectionManager;

  private readonly inputSystem: InputSystem;
  private readonly movementSystem: MovementSystem;
  private readonly combatSystem: CombatSystem;
  private readonly aiSystem: AISystem;
  private readonly networkSyncSystem: NetworkSyncSystem;
  private readonly spawnSystem: SpawnSystem;

  private tickInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private currentTick = 0;

  private httpServer: http.Server | null = null;
  private wss: WebSocketServer | null = null;

  constructor() {
    this.worldManager = new WorldManager(WORLD.SEED);
    this.entityManager = new EntityManager();
    this.connectionManager = new ConnectionManager();

    this.inputSystem = new InputSystem();
    this.movementSystem = new MovementSystem();
    this.combatSystem = new CombatSystem();
    this.aiSystem = new AISystem();
    this.networkSyncSystem = new NetworkSyncSystem();
    this.spawnSystem = new SpawnSystem();
  }

  // -----------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------

  /**
   * Start the HTTP + WebSocket server and begin the game loop.
   */
  start(port: number): void {
    // --- HTTP server (express) ---
    const app = express();
    app.get('/health', (_req, res) => {
      res.json({
        status: 'ok',
        players: this.connectionManager.playerCount,
        tick: this.currentTick,
        chunks: this.worldManager.loadedChunkCount,
      });
    });

    this.httpServer = http.createServer(app);

    // --- WebSocket server ---
    this.wss = new WebSocketServer({ server: this.httpServer });
    this.wss.on('connection', (ws, req) => this.handleConnection(ws, req));

    // --- Start listening ---
    this.httpServer.listen(port, () => {
      console.log(`[GameServer] Listening on port ${port}`);
      console.log(`[GameServer] Tick rate: ${GAME.TICK_RATE} tps (${TICK_INTERVAL_MS}ms interval)`);
      console.log(`[GameServer] World seed: ${WORLD.SEED}`);
    });

    // --- Game loop ---
    this.tickInterval = setInterval(() => this.tick(), TICK_INTERVAL_MS);

    // --- Heartbeat check (every HEARTBEAT_INTERVAL_MS) ---
    this.heartbeatInterval = setInterval(
      () => this.checkHeartbeats(),
      NETWORK.HEARTBEAT_INTERVAL_MS,
    );

    console.log('[GameServer] Started');
  }

  /**
   * Gracefully shut down the server.
   */
  stop(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }

    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (this.wss) {
      for (const client of this.wss.clients) {
        client.close();
      }
      this.wss.close();
      this.wss = null;
    }

    if (this.httpServer) {
      this.httpServer.close();
      this.httpServer = null;
    }

    console.log('[GameServer] Stopped');
  }

  // -----------------------------------------------------------------------
  // Game loop
  // -----------------------------------------------------------------------

  private tick(): void {
    this.currentTick++;

    // 1. Process buffered player inputs
    this.inputSystem.update(
      this.entityManager,
      this.worldManager,
      this.combatSystem,
      this.connectionManager,
      this.currentTick,
    );

    // 2. Run monster AI
    this.aiSystem.update(this.entityManager, this.combatSystem, this.currentTick);

    // 3. Apply movement and resolve collisions
    this.movementSystem.update(this.entityManager, this.worldManager);

    // 4. Resolve combat
    this.combatSystem.update(this.entityManager, this.connectionManager, this.currentTick);

    // 5. Handle spawning/respawning (consume deaths from combat)
    const deaths = this.combatSystem.consumeDeaths();
    this.spawnSystem.update(
      this.entityManager,
      this.worldManager,
      this.connectionManager,
      this.currentTick,
      deaths,
    );

    // 6. Build and queue network state updates
    this.networkSyncSystem.update(
      this.entityManager,
      this.connectionManager,
      this.worldManager,
    );

    // 7. Flush all queued messages to clients
    this.connectionManager.flushAll();

    // --- Periodic maintenance (every 60 seconds / 1200 ticks) ---
    if (this.currentTick % (60 * GAME.TICK_RATE) === 0) {
      this.periodicMaintenance();
    }
  }

  // -----------------------------------------------------------------------
  // Connection handling
  // -----------------------------------------------------------------------

  private handleConnection(ws: WebSocket, req: http.IncomingMessage): void {
    const remoteAddr = req.socket.remoteAddress ?? 'unknown';
    console.log(`[GameServer] New WebSocket connection from ${remoteAddr}`);

    // The player is not "joined" yet -- we wait for the 'join' message.
    // Store the ws temporarily so we can associate it on join.
    let sessionId: string | null = null;

    ws.on('message', (data) => {
      try {
        const raw = typeof data === 'string' ? data : data.toString('utf-8');

        // Guard against oversized messages
        if (raw.length > NETWORK.MAX_MESSAGE_SIZE) {
          ws.send(JSON.stringify({
            type: 'error',
            payload: { code: 'MSG_TOO_LARGE', message: 'Message exceeds maximum size' },
          }));
          return;
        }

        const msg = JSON.parse(raw) as ClientMessage;

        if (sessionId === null) {
          // Player has not joined yet -- only accept 'join'
          if (msg.type !== 'join') {
            ws.send(JSON.stringify({
              type: 'error',
              payload: { code: 'NOT_JOINED', message: 'Send a join message first' },
            }));
            return;
          }

          sessionId = this.handleJoin(ws, msg.payload.name);
          return;
        }

        // Player is joined -- forward message to the game systems
        this.handleMessage(sessionId, msg);
      } catch (err) {
        console.error('[GameServer] Failed to parse message:', err);
        ws.send(JSON.stringify({
          type: 'error',
          payload: { code: 'INVALID_MESSAGE', message: 'Could not parse message' },
        }));
      }
    });

    ws.on('close', () => {
      if (sessionId !== null) {
        this.handleDisconnect(sessionId);
      }
    });

    ws.on('error', (err) => {
      console.error(`[GameServer] WebSocket error (${sessionId ?? 'pre-join'}):`, err);
      if (sessionId !== null) {
        this.handleDisconnect(sessionId);
      }
    });
  }

  /**
   * Handle a 'join' message: create session, spawn player entity, send welcome.
   */
  private handleJoin(ws: WebSocket, rawName: string): string {
    // Validate name
    const name = rawName.trim().slice(0, GAME.MAX_NAME_LENGTH);
    if (name.length < GAME.MIN_NAME_LENGTH) {
      ws.send(JSON.stringify({
        type: 'error',
        payload: { code: 'INVALID_NAME', message: `Name must be at least ${GAME.MIN_NAME_LENGTH} characters` },
      }));
      // Return a temporary ID; this connection will likely be closed by the client
      return '';
    }

    // Check player cap
    if (this.connectionManager.playerCount >= GAME.MAX_PLAYERS_PER_INSTANCE) {
      ws.send(JSON.stringify({
        type: 'error',
        payload: { code: 'SERVER_FULL', message: 'Server is full' },
      }));
      return '';
    }

    // Create session
    const sessionId = this.connectionManager.addPlayer(ws, name);

    // Spawn player entity
    const entityId = this.spawnSystem.spawnPlayer(
      this.entityManager,
      this.worldManager,
      sessionId,
      name,
    );

    const pos = this.entityManager.getComponent(entityId, 'position')!;

    // Send welcome message
    this.connectionManager.queueMessage(sessionId, {
      type: 'welcome',
      payload: {
        playerId: String(entityId),
        worldSeed: WORLD.SEED,
      },
    });

    // Send initial chunks around spawn
    this.networkSyncSystem.sendInitialChunks(
      sessionId,
      pos.x,
      pos.y,
      this.connectionManager,
      this.worldManager,
    );

    // Flush the welcome + chunk messages immediately so the client
    // does not have to wait for the next tick.
    this.connectionManager.flushAll();

    console.log(
      `[GameServer] Player "${name}" joined as entity ${entityId} at (${pos.x}, ${pos.y})`,
    );

    return sessionId;
  }

  /**
   * Route an authenticated player's message to the appropriate system.
   */
  private handleMessage(sessionId: string, msg: ClientMessage): void {
    const entityId = this.entityManager.getEntityForSession(sessionId);
    if (entityId === undefined) {
      // Player entity may have been destroyed (e.g. death). Ignore until respawn.
      // Still handle pings though.
      if (msg.type === 'ping') {
        this.connectionManager.touchHeartbeat(sessionId);
        this.connectionManager.queueMessage(sessionId, {
          type: 'pong',
          payload: { timestamp: msg.payload.timestamp },
        });
      }
      return;
    }

    this.inputSystem.bufferInput(entityId, sessionId, msg);
  }

  /**
   * Handle a player disconnecting.
   */
  private handleDisconnect(sessionId: string): void {
    if (!sessionId) return;

    const session = this.connectionManager.getSession(sessionId);
    if (!session) return;

    const entityId = this.entityManager.getEntityForSession(sessionId);
    if (entityId !== undefined) {
      // Broadcast despawn to nearby players
      const pos = this.entityManager.getComponent(entityId, 'position');
      if (pos) {
        this.connectionManager.broadcastToNearby(
          pos,
          GAME.VIEW_DISTANCE,
          { type: 'despawn', payload: { entityId: String(entityId) } },
          this.entityManager,
        );
      }

      // Clean up systems
      this.inputSystem.removeEntity(entityId);
      this.aiSystem.removeEntity(entityId);

      // Destroy entity
      this.entityManager.unlinkSession(sessionId);
      this.entityManager.destroyEntity(entityId);
    }

    // Clean up network state
    this.networkSyncSystem.removePlayer(sessionId);
    this.connectionManager.removePlayer(sessionId);
  }

  // -----------------------------------------------------------------------
  // Maintenance
  // -----------------------------------------------------------------------

  private checkHeartbeats(): void {
    const timedOut = this.connectionManager.getTimedOutSessions();
    for (const sessionId of timedOut) {
      console.log(`[GameServer] Session ${sessionId} timed out`);
      const session = this.connectionManager.getSession(sessionId);
      if (session) {
        session.ws.close();
      }
      this.handleDisconnect(sessionId);
    }
  }

  private periodicMaintenance(): void {
    // Gather player positions for chunk eviction
    const playerEntities = this.entityManager.getEntitiesWithComponents('player', 'position');
    const positions = playerEntities.map((eid) => {
      const pos = this.entityManager.getComponent(eid, 'position')!;
      return { x: pos.x, y: pos.y };
    });

    // Evict far-away chunks (keep 5 chunk radius around each player)
    const unloaded = this.worldManager.unloadDistantChunks(positions, 5);
    if (unloaded > 0) {
      console.log(
        `[GameServer] Maintenance: unloaded ${unloaded} distant chunks. ` +
        `Active: ${this.worldManager.loadedChunkCount} chunks, ` +
        `${this.connectionManager.playerCount} players, ` +
        `tick ${this.currentTick}`,
      );
    }
  }
}
