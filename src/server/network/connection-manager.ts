/**
 * ConnectionManager: manages WebSocket connections and player sessions.
 *
 * Each connected player has a PlayerSession that buffers outgoing messages
 * during a tick. At the end of every tick, `flushAll()` sends all queued
 * messages in a single batch per player.
 */

import type { WebSocket } from 'ws';
import type { ServerMessage } from '../../shared/types/network.js';
import type { Position } from '../../shared/types/game.js';
import { NETWORK } from '../../shared/constants/index.js';
import { generateId, distance } from '../../shared/utils/index.js';
import type { EntityManager } from '../entities/entity-manager.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PlayerSession {
  id: string;
  ws: WebSocket;
  name: string;
  lastHeartbeat: number;
  messageQueue: ServerMessage[];
}

// ---------------------------------------------------------------------------
// ConnectionManager
// ---------------------------------------------------------------------------

export class ConnectionManager {
  private readonly sessions = new Map<string, PlayerSession>();

  /**
   * Register a new player session for the given WebSocket.
   * Returns the generated player/session ID.
   */
  addPlayer(ws: WebSocket, name: string): string {
    const id = generateId();
    const session: PlayerSession = {
      id,
      ws,
      name,
      lastHeartbeat: Date.now(),
      messageQueue: [],
    };
    this.sessions.set(id, session);
    console.log(`[ConnectionManager] Player joined: ${name} (${id})`);
    return id;
  }

  /**
   * Remove a player session and clean up.
   */
  removePlayer(playerId: string): void {
    const session = this.sessions.get(playerId);
    if (session) {
      console.log(`[ConnectionManager] Player left: ${session.name} (${playerId})`);
      this.sessions.delete(playerId);
    }
  }

  /**
   * Retrieve a session by player ID.
   */
  getSession(playerId: string): PlayerSession | undefined {
    return this.sessions.get(playerId);
  }

  /**
   * Iterate over all active sessions.
   */
  getAllSessions(): IterableIterator<PlayerSession> {
    return this.sessions.values();
  }

  /**
   * Number of connected players.
   */
  get playerCount(): number {
    return this.sessions.size;
  }

  /**
   * Buffer a message for a specific player. It will be sent on `flushAll()`.
   */
  queueMessage(playerId: string, msg: ServerMessage): void {
    const session = this.sessions.get(playerId);
    if (session) {
      session.messageQueue.push(msg);
    }
  }

  /**
   * Queue a message to every player whose entity is within `viewDistance`
   * of the given world position.
   *
   * Requires an EntityManager to look up each player entity's position.
   */
  broadcastToNearby(
    position: Position,
    viewDistance: number,
    msg: ServerMessage,
    entityManager: EntityManager,
  ): void {
    for (const session of this.sessions.values()) {
      const entityId = entityManager.getEntityForSession(session.id);
      if (entityId === undefined) continue;

      const pos = entityManager.getComponent(entityId, 'position');
      if (pos === undefined) continue;

      if (distance(position, pos) <= viewDistance) {
        session.messageQueue.push(msg);
      }
    }
  }

  /**
   * Broadcast a message to ALL connected players unconditionally.
   */
  broadcastAll(msg: ServerMessage): void {
    for (const session of this.sessions.values()) {
      session.messageQueue.push(msg);
    }
  }

  /**
   * Send all queued messages for every session and clear the queues.
   * Messages are serialised as JSON (will be switched to MessagePack later).
   */
  flushAll(): void {
    for (const session of this.sessions.values()) {
      if (session.messageQueue.length === 0) continue;
      if (session.ws.readyState !== 1 /* WebSocket.OPEN */) {
        session.messageQueue.length = 0;
        continue;
      }

      for (const msg of session.messageQueue) {
        try {
          session.ws.send(JSON.stringify(msg));
        } catch (err) {
          console.error(
            `[ConnectionManager] Failed to send to ${session.id}:`,
            err,
          );
        }
      }

      session.messageQueue.length = 0;
    }
  }

  /**
   * Update heartbeat timestamp for a session.
   */
  touchHeartbeat(playerId: string): void {
    const session = this.sessions.get(playerId);
    if (session) {
      session.lastHeartbeat = Date.now();
    }
  }

  /**
   * Return session IDs that have not sent a heartbeat within TIMEOUT_MS.
   */
  getTimedOutSessions(): string[] {
    const now = Date.now();
    const timedOut: string[] = [];

    for (const session of this.sessions.values()) {
      if (now - session.lastHeartbeat > NETWORK.TIMEOUT_MS) {
        timedOut.push(session.id);
      }
    }

    return timedOut;
  }
}
