/**
 * Spawn-point logic: safe player spawn locations and per-chunk monster spawn
 * point enumeration.
 *
 * All lookups are deterministic — no randomness is introduced here beyond
 * what is already baked into the world generator.
 */

import type { Position } from '../../shared/types/game.js';
import { Chunk, TileType } from '../../shared/types/world.js';
import { WORLD } from '../../shared/constants/index.js';
import type { WorldManager } from './world-manager.js';

// ---------------------------------------------------------------------------
// Monster type catalogue
// ---------------------------------------------------------------------------

export type MonsterType = 'wolf' | 'bandit' | 'troll';

export interface MonsterSpawnPoint {
  position: Position; // World-absolute coordinates
  monsterType: MonsterType;
}

// ---------------------------------------------------------------------------
// Tile → monster mappings
// ---------------------------------------------------------------------------

/** Which monster types spawn on each terrain type. */
const TILE_MONSTERS: Partial<Record<TileType, MonsterType[]>> = {
  [TileType.Forest]: ['wolf', 'bandit'],
  [TileType.Mountain]: ['troll'],
  [TileType.Stone]: ['troll'],
};

/** Road-adjacent grass tiles can spawn bandits. */
const BANDIT_TILE = TileType.Grass;
const BANDIT_MONSTER: MonsterType = 'bandit';

// ---------------------------------------------------------------------------
// Spawn point helpers
// ---------------------------------------------------------------------------

/** Safe tiles a player can spawn on. */
const SAFE_SPAWN_TILES = new Set<TileType>([TileType.Grass, TileType.Road]);

/** How many chunks away from (0,0) we search when looking for a spawn. */
const SPAWN_SEARCH_RADIUS = 4;

/**
 * Find a safe grass/road tile near world origin (0, 0) to use as the initial
 * player spawn point.
 *
 * The search expands outward in concentric chunk rings so the result is
 * deterministic (same world seed → same spawn point) and as close to the
 * centre as possible.
 *
 * @param worldManager - Authoritative world state.
 * @returns World-coordinate position of the spawn tile.
 * @throws If no safe tile is found within the search radius (should not happen
 *         with a healthy world seed — indicates a degenerate noise result).
 */
export function findSpawnPoint(worldManager: WorldManager): Position {
  const size = WORLD.CHUNK_SIZE;

  for (let radius = 0; radius <= SPAWN_SEARCH_RADIUS; radius++) {
    for (let cy = -radius; cy <= radius; cy++) {
      for (let cx = -radius; cx <= radius; cx++) {
        // Only examine the perimeter of each concentric ring
        if (Math.abs(cx) !== radius && Math.abs(cy) !== radius) continue;

        const chunk = worldManager.getChunk(cx, cy);
        const baseX = cx * size;
        const baseY = cy * size;

        // Scan from the centre of the chunk outward for a safe tile
        const half = size / 2;
        for (let dy = 0; dy < half; dy++) {
          for (let dx = 0; dx < half; dx++) {
            const tile = chunk.tiles[half + dy]?.[half + dx];
            if (tile !== undefined && SAFE_SPAWN_TILES.has(tile)) {
              return { x: baseX + half + dx, y: baseY + half + dy };
            }
          }
        }
      }
    }
  }

  // Absolute fallback: origin (should never be reached on valid terrain)
  return { x: 0, y: 0 };
}

/**
 * Return all suitable monster spawn positions within a chunk.
 *
 * Rules:
 *   - Forest tiles → wolves and/or bandits.
 *   - Mountain / Stone tiles → trolls.
 *   - Grass tiles adjacent to a Road tile → bandits.
 *
 * Not every qualifying tile is returned — we sample every 4th tile in both
 * axes to keep the result sparse and avoid CPU overhead at game start.
 *
 * @param chunk - The chunk to analyse.
 * @returns Array of `{position, monsterType}` pairs in world coordinates.
 */
export function getMonsterSpawnPoints(chunk: Chunk): MonsterSpawnPoint[] {
  const size = WORLD.CHUNK_SIZE;
  const baseX = chunk.x * size;
  const baseY = chunk.y * size;
  const result: MonsterSpawnPoint[] = [];

  for (let ty = 0; ty < size; ty += 4) {
    for (let tx = 0; tx < size; tx += 4) {
      const tile = chunk.tiles[ty][tx];

      // --- Forest / mountain / stone ---
      const monsters = TILE_MONSTERS[tile];
      if (monsters !== undefined && monsters.length > 0) {
        // Pick the first monster type deterministically
        result.push({
          position: { x: baseX + tx, y: baseY + ty },
          monsterType: monsters[0],
        });
        continue;
      }

      // --- Bandit spawns on grass adjacent to a road ---
      if (tile === BANDIT_TILE) {
        if (isAdjacentToRoad(chunk.tiles, tx, ty, size)) {
          result.push({
            position: { x: baseX + tx, y: baseY + ty },
            monsterType: BANDIT_MONSTER,
          });
        }
      }
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Return true if any of the 4 cardinal neighbours of (tx, ty) is a Road tile.
 */
function isAdjacentToRoad(
  tiles: TileType[][],
  tx: number,
  ty: number,
  size: number,
): boolean {
  const neighbours: Array<[number, number]> = [
    [tx - 1, ty],
    [tx + 1, ty],
    [tx, ty - 1],
    [tx, ty + 1],
  ];
  return neighbours.some(([nx, ny]) => {
    if (nx < 0 || ny < 0 || nx >= size || ny >= size) return false;
    return tiles[ny][nx] === TileType.Road;
  });
}
