/**
 * InputSystem: buffers and processes client inputs once per tick.
 *
 * Client messages are queued as they arrive on the WebSocket and then
 * consumed in bulk during the tick's input phase. This decouples network
 * I/O from the deterministic game loop.
 */

import type { ClientMessage, Direction, ChatChannel } from '../../shared/types/network.js';
import { PLAYER, GAME } from '../../shared/constants/index.js';
import type {
  EntityManager,
  EntityId,
} from '../entities/entity-manager.js';
import type { WorldManager } from '../world/world-manager.js';
import type { CombatSystem } from './combat-system.js';
import type { ConnectionManager } from '../network/connection-manager.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface BufferedInput {
  entityId: EntityId;
  sessionId: string;
  message: ClientMessage;
}

// ---------------------------------------------------------------------------
// Direction deltas
// ---------------------------------------------------------------------------

const DIRECTION_DELTA: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

// ---------------------------------------------------------------------------
// InputSystem
// ---------------------------------------------------------------------------

export class InputSystem {
  private queue: BufferedInput[] = [];

  /** Per-entity last-move timestamp for cooldown enforcement. */
  private readonly lastMoveTime = new Map<EntityId, number>();

  /**
   * Buffer a client message to be processed on the next tick.
   */
  bufferInput(entityId: EntityId, sessionId: string, message: ClientMessage): void {
    this.queue.push({ entityId, sessionId, message });
  }

  /**
   * Process all buffered inputs for this tick.
   */
  update(
    entityManager: EntityManager,
    _worldManager: WorldManager,
    combatSystem: CombatSystem,
    connectionManager: ConnectionManager,
    _currentTick: number,
  ): void {
    const now = Date.now();

    for (const input of this.queue) {
      const { entityId, sessionId, message } = input;

      // Skip if the entity was destroyed (e.g. player died mid-tick)
      if (!entityManager.entityExists(entityId)) continue;

      switch (message.type) {
        case 'move':
          this.handleMove(entityManager, entityId, message.payload.direction, now);
          break;

        case 'attack':
          this.handleAttack(entityManager, entityId, message.payload.targetId, combatSystem);
          break;

        case 'chat':
          this.handleChat(
            entityManager,
            connectionManager,
            entityId,
            sessionId,
            message.payload.channel,
            message.payload.message,
          );
          break;

        case 'ping':
          connectionManager.queueMessage(sessionId, {
            type: 'pong',
            payload: { timestamp: message.payload.timestamp },
          });
          connectionManager.touchHeartbeat(sessionId);
          break;

        default:
          // Unhandled message types are silently ignored for now
          break;
      }
    }

    // Clear the queue for the next tick
    this.queue.length = 0;
  }

  /**
   * Clean up tracking data when an entity is removed.
   */
  removeEntity(entityId: EntityId): void {
    this.lastMoveTime.delete(entityId);
  }

  // -----------------------------------------------------------------------
  // Handlers
  // -----------------------------------------------------------------------

  private handleMove(
    entityManager: EntityManager,
    entityId: EntityId,
    direction: Direction,
    now: number,
  ): void {
    // Validate direction
    const delta = DIRECTION_DELTA[direction];
    if (!delta) return;

    // Enforce movement cooldown
    const lastMove = this.lastMoveTime.get(entityId) ?? 0;
    if (now - lastMove < PLAYER.MOVE_COOLDOWN_MS) return;

    // Set velocity -- the MovementSystem will apply it and check collisions
    const velocity = entityManager.getComponent(entityId, 'velocity');
    if (velocity) {
      velocity.dx = delta.dx;
      velocity.dy = delta.dy;
      this.lastMoveTime.set(entityId, now);
    }
  }

  private handleAttack(
    entityManager: EntityManager,
    attackerId: EntityId,
    targetIdStr: string,
    combatSystem: CombatSystem,
  ): void {
    const targetId = parseInt(targetIdStr, 10);
    if (isNaN(targetId)) return;
    if (!entityManager.entityExists(targetId)) return;

    // Check both entities have required components
    const attackerPos = entityManager.getComponent(attackerId, 'position');
    const targetPos = entityManager.getComponent(targetId, 'position');
    if (!attackerPos || !targetPos) return;

    // Range check: melee = 2 tiles
    const dx = Math.abs(attackerPos.x - targetPos.x);
    const dy = Math.abs(attackerPos.y - targetPos.y);
    if (dx > 2 || dy > 2) return;

    combatSystem.queueAttack(attackerId, targetId);
  }

  private handleChat(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    entityId: EntityId,
    _sessionId: string,
    channel: ChatChannel,
    message: string,
  ): void {
    // Sanitise: trim, enforce max length
    const sanitised = message.trim().slice(0, 200);
    if (sanitised.length === 0) return;

    const player = entityManager.getComponent(entityId, 'player');
    if (!player) return;

    const chatMsg = {
      type: 'chat_message' as const,
      payload: {
        channel,
        sender: player.name,
        message: sanitised,
      },
    };

    if (channel === 'global' || channel === 'trade') {
      // Global/trade: broadcast to everyone
      connectionManager.broadcastAll(chatMsg);
    } else if (channel === 'local') {
      // Local: broadcast to nearby players
      const pos = entityManager.getComponent(entityId, 'position');
      if (pos) {
        connectionManager.broadcastToNearby(pos, GAME.VIEW_DISTANCE, chatMsg, entityManager);
      }
    }
    // Whisper, guild, alliance channels will be implemented later
  }
}
