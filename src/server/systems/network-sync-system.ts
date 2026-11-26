/**
 * NetworkSyncSystem: builds and queues per-player entity snapshots.
 *
 * Every tick this system checks which entities are within VIEW_DISTANCE of
 * each player and sends an `entities_update` message containing their
 * NetworkEntity representations.
 *
 * It also detects when a player crosses a chunk boundary and sends new
 * chunks to them.
 */

import type { NetworkEntity } from '../../shared/types/network.js';
import { GAME } from '../../shared/constants/index.js';
import { worldToChunk, chunkKey, distance } from '../../shared/utils/index.js';
import type {
  EntityManager,
  EntityId,
} from '../entities/entity-manager.js';
import type { ConnectionManager } from '../network/connection-manager.js';
import type { WorldManager } from '../world/world-manager.js';

// ---------------------------------------------------------------------------
// NetworkSyncSystem
// ---------------------------------------------------------------------------

export class NetworkSyncSystem {
  /**
   * Track which chunk keys each player has already received, so we only
   * send new ones when they move into a new area.
   */
  private readonly sentChunks = new Map<string, Set<string>>();

  /**
   * Track which entity IDs were last sent to each player session.
   * Prepared for future delta-compression optimisation.
   */
  private readonly lastSentEntities = new Map<string, Set<EntityId>>();

  update(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    worldManager: WorldManager,
  ): void {
    for (const session of connectionManager.getAllSessions()) {
      const entityId = entityManager.getEntityForSession(session.id);
      if (entityId === undefined) continue;

      const playerPos = entityManager.getComponent(entityId, 'position');
      if (!playerPos) continue;

      // ----- Send new chunks when the player crosses chunk boundaries -----
      this.sendNewChunks(session.id, playerPos.x, playerPos.y, connectionManager, worldManager);

      // ----- Build entity snapshot -----
      const nearbyEntities = this.gatherNearbyEntities(
        entityManager,
        entityId,
        playerPos.x,
        playerPos.y,
      );

      // ----- Send player_update with the player's own state -----
      const playerHealth = entityManager.getComponent(entityId, 'health');
      const playerComp = entityManager.getComponent(entityId, 'player');
      if (playerHealth && playerComp) {
        connectionManager.queueMessage(session.id, {
          type: 'player_update',
          payload: {
            id: String(entityId),
            position: { x: playerPos.x, y: playerPos.y },
            health: playerHealth.current,
          },
        });
      }

      // ----- Queue entities_update -----
      connectionManager.queueMessage(session.id, {
        type: 'entities_update',
        payload: { entities: nearbyEntities },
      });

      // Track sent entities for future delta optimisation
      const sentSet = new Set(nearbyEntities.map((e) => parseInt(e.id, 10)));
      this.lastSentEntities.set(session.id, sentSet);
    }
  }

  /**
   * Clean up tracking data when a player disconnects.
   */
  removePlayer(sessionId: string): void {
    this.sentChunks.delete(sessionId);
    this.lastSentEntities.delete(sessionId);
  }

  /**
   * Initialise chunk tracking for a new player and send initial chunks.
   */
  sendInitialChunks(
    sessionId: string,
    worldX: number,
    worldY: number,
    connectionManager: ConnectionManager,
    worldManager: WorldManager,
  ): void {
    // Ensure the sent-chunks set exists
    this.sentChunks.set(sessionId, new Set());
    this.sendNewChunks(sessionId, worldX, worldY, connectionManager, worldManager);
  }

  // -----------------------------------------------------------------------
  // Internals
  // -----------------------------------------------------------------------

  /**
   * Determine if the player needs new chunks and queue them.
   */
  private sendNewChunks(
    sessionId: string,
    worldX: number,
    worldY: number,
    connectionManager: ConnectionManager,
    worldManager: WorldManager,
  ): void {
    const { cx, cy } = worldToChunk({ x: worldX, y: worldY });
    const radius = GAME.CHUNK_LOAD_RADIUS;

    let sent = this.sentChunks.get(sessionId);
    if (!sent) {
      sent = new Set();
      this.sentChunks.set(sessionId, sent);
    }

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const key = chunkKey(cx + dx, cy + dy);
        if (sent.has(key)) continue;

        const chunk = worldManager.getChunk(cx + dx, cy + dy);

        // Convert TileType[][] to number[][] (they are already numbers but
        // this makes the intent explicit and keeps the type checker happy).
        const tiles: number[][] = chunk.tiles.map((row) => [...row]);

        connectionManager.queueMessage(sessionId, {
          type: 'world_chunk',
          payload: {
            chunkX: chunk.x,
            chunkY: chunk.y,
            tiles,
          },
        });

        sent.add(key);
      }
    }
  }

  /**
   * Gather all entities within VIEW_DISTANCE of the given world position
   * and convert them to NetworkEntity format.
   */
  private gatherNearbyEntities(
    entityManager: EntityManager,
    _viewerEntityId: EntityId,
    worldX: number,
    worldY: number,
  ): NetworkEntity[] {
    const viewPos = { x: worldX, y: worldY };
    const result: NetworkEntity[] = [];

    // All entities that can be rendered (have position + sprite)
    const renderableIds = entityManager.getEntitiesWithComponents('position', 'sprite');

    for (const eid of renderableIds) {
      const pos = entityManager.getComponent(eid, 'position')!;

      // Skip entities outside view distance
      if (distance(viewPos, pos) > GAME.VIEW_DISTANCE) continue;

      const sprite = entityManager.getComponent(eid, 'sprite')!;
      const health = entityManager.getComponent(eid, 'health');

      // Determine entity type string
      let entityType = 'unknown';
      let name: string | undefined;

      const playerComp = entityManager.getComponent(eid, 'player');
      if (playerComp) {
        entityType = 'player';
        name = playerComp.name;
      } else if (entityManager.hasComponent(eid, 'monster')) {
        const monsterComp = entityManager.getComponent(eid, 'monster')!;
        entityType = 'monster';
        name = monsterComp.type;
      }

      const networkEntity: NetworkEntity = {
        id: String(eid),
        type: entityType,
        position: { x: pos.x, y: pos.y },
        sprite: { char: sprite.char, color: sprite.color },
        name,
        health: health?.current,
        maxHealth: health?.max,
      };

      result.push(networkEntity);
    }

    return result;
  }
}
