/**
 * MovementSystem: applies velocities to positions and resolves tile collisions.
 *
 * Movement in Crik is discrete -- entities move exactly 1 tile per move
 * action. The velocity component is treated as a "pending move delta" that
 * is applied and then zeroed each tick.
 */

import { TileType } from '../../shared/types/world.js';
import type { EntityManager } from '../entities/entity-manager.js';
import type { WorldManager } from '../world/world-manager.js';

// ---------------------------------------------------------------------------
// Impassable tile set
// ---------------------------------------------------------------------------

const IMPASSABLE_TILES = new Set<TileType>([
  TileType.Water,
  TileType.Mountain,
  TileType.WallStone,
  TileType.WallWood,
]);

// ---------------------------------------------------------------------------
// MovementSystem
// ---------------------------------------------------------------------------

export class MovementSystem {
  /**
   * For every entity that has both a position and a velocity, attempt to
   * apply the velocity as a discrete tile move.
   *
   * - If the destination tile is impassable the move is rejected.
   * - On success the entity's networkSync is marked dirty.
   * - Velocity is always zeroed after processing, regardless of success.
   */
  update(entityManager: EntityManager, worldManager: WorldManager): void {
    const movers = entityManager.getEntitiesWithComponents('position', 'velocity');

    for (const entityId of movers) {
      const velocity = entityManager.getComponent(entityId, 'velocity')!;

      // No pending move
      if (velocity.dx === 0 && velocity.dy === 0) continue;

      const position = entityManager.getComponent(entityId, 'position')!;

      const newX = position.x + velocity.dx;
      const newY = position.y + velocity.dy;

      // Reset velocity immediately (one-shot move)
      velocity.dx = 0;
      velocity.dy = 0;

      // Tile collision check
      const tile = worldManager.getTile(newX, newY);
      if (IMPASSABLE_TILES.has(tile)) continue;

      // Apply move
      position.x = newX;
      position.y = newY;

      // Mark dirty for network sync
      const sync = entityManager.getComponent(entityId, 'networkSync');
      if (sync) {
        sync.dirty = true;
      }
    }
  }
}
