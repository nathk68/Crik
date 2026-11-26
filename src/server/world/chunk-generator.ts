/**
 * Chunk generation: produces a deterministic Chunk from a world seed and
 * chunk coordinates.
 *
 * Performance target: < 5 ms per 64×64 chunk on modern hardware.
 */

import Alea from 'alea';
import { WORLD } from '../../shared/constants/index.js';
import { Chunk, ChunkStructure, TileType } from '../../shared/types/world.js';
import { getBiome } from './biome.js';
import { createSeededNoise, octaveNoise } from './noise.js';

// ---------------------------------------------------------------------------
// Noise configuration
// ---------------------------------------------------------------------------

/** Octave settings for the elevation noise layer. */
const ELEVATION_OCTAVES = 6;
const ELEVATION_PERSISTENCE = 0.5;
const ELEVATION_LACUNARITY = 2.0;

/** Octave settings for the moisture noise layer.
 *  Offset the seed so moisture and elevation are uncorrelated. */
const MOISTURE_SEED_OFFSET = 999_983; // Large prime to decorrelate
const MOISTURE_OCTAVES = 4;
const MOISTURE_PERSISTENCE = 0.5;
const MOISTURE_LACUNARITY = 2.0;

// ---------------------------------------------------------------------------
// Structure configuration
// ---------------------------------------------------------------------------

/** Probability that a qualifying chunk spawns a village (0–1). */
const VILLAGE_CHANCE = 0.08;
/** Probability that a qualifying chunk spawns a dungeon entrance (0–1). */
const DUNGEON_CHANCE = 0.12;

/** Minimum consecutive grass tiles required before a village can be placed. */
const VILLAGE_MIN_GRASS = 400; // ~10 % of chunk

/** Village footprint size (tiles). */
const VILLAGE_WIDTH = 9;
const VILLAGE_HEIGHT = 7;

/** Dungeon footprint size (tiles). */
const DUNGEON_WIDTH = 7;
const DUNGEON_HEIGHT = 7;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Count how many tiles in a 2-D tile array match a given type.
 */
function countTiles(tiles: TileType[][], type: TileType): number {
  let count = 0;
  for (const row of tiles) {
    for (const tile of row) {
      if (tile === type) count++;
    }
  }
  return count;
}

/**
 * Find the first position (top-left corner) in the tile grid where a
 * rectangular area of the given size is entirely covered by one of the
 * allowed tile types.
 *
 * Returns null if no such position exists.
 */
function findClearArea(
  tiles: TileType[][],
  width: number,
  height: number,
  allowed: TileType[],
  rng: ReturnType<typeof Alea>,
): { x: number; y: number } | null {
  const size = WORLD.CHUNK_SIZE;
  const candidates: Array<{ x: number; y: number }> = [];

  for (let ty = 0; ty <= size - height; ty++) {
    for (let tx = 0; tx <= size - width; tx++) {
      let clear = true;
      outer: for (let dy = 0; dy < height; dy++) {
        for (let dx = 0; dx < width; dx++) {
          if (!allowed.includes(tiles[ty + dy][tx + dx])) {
            clear = false;
            break outer;
          }
        }
      }
      if (clear) candidates.push({ x: tx, y: ty });
    }
  }

  if (candidates.length === 0) return null;

  // Pick deterministically using the chunk PRNG
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx];
}

/**
 * Stamp a rectangular building (walls, floor, one door) into the tile grid.
 *
 * Layout:
 *   WWWWWWWWW
 *   W.......W
 *   W.......W
 *   D.......W   ← door on the left-centre wall
 *   W.......W
 *   W.......W
 *   WWWWWWWWW
 */
function stampBuilding(
  tiles: TileType[][],
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const doorRow = y + Math.floor(height / 2);

  for (let dy = 0; dy < height; dy++) {
    for (let dx = 0; dx < width; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      const isEdge =
        dx === 0 || dx === width - 1 || dy === 0 || dy === height - 1;

      if (isEdge) {
        // Door on left wall, middle row
        if (dx === 0 && ty === doorRow) {
          tiles[ty][tx] = TileType.Door;
        } else {
          tiles[ty][tx] = TileType.WallStone;
        }
      } else {
        tiles[ty][tx] = TileType.Floor;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a complete, deterministic chunk from a world seed and coordinates.
 *
 * The generation pipeline:
 *   1. Sample elevation + moisture noise at every tile world position.
 *   2. Assign biome TileType via `getBiome`.
 *   3. Use a per-chunk PRNG to decide structure placement.
 *   4. Stamp structures into the tile grid and record them in `structures`.
 *
 * @param worldSeed - Master seed for the entire world.
 * @param chunkX    - Chunk X coordinate (can be negative).
 * @param chunkY    - Chunk Y coordinate (can be negative).
 * @returns A fully populated Chunk object.
 */
export function generateChunk(
  worldSeed: number,
  chunkX: number,
  chunkY: number,
): Chunk {
  const size = WORLD.CHUNK_SIZE;
  const scale = WORLD.BIOME_SCALE;

  // --- Create seeded noise generators ---
  const elevationNoise = createSeededNoise(worldSeed);
  const moistureNoise = createSeededNoise(worldSeed + MOISTURE_SEED_OFFSET);

  // --- Allocate tile grid ---
  const tiles: TileType[][] = Array.from({ length: size }, () =>
    new Array<TileType>(size).fill(TileType.Grass),
  );

  // --- Fill tiles ---
  for (let ty = 0; ty < size; ty++) {
    for (let tx = 0; tx < size; tx++) {
      const worldX = chunkX * size + tx;
      const worldY = chunkY * size + ty;

      const elevation = octaveNoise(
        elevationNoise,
        worldX * scale,
        worldY * scale,
        ELEVATION_OCTAVES,
        ELEVATION_PERSISTENCE,
        ELEVATION_LACUNARITY,
      );

      const moisture = octaveNoise(
        moistureNoise,
        worldX * scale,
        worldY * scale,
        MOISTURE_OCTAVES,
        MOISTURE_PERSISTENCE,
        MOISTURE_LACUNARITY,
      );

      tiles[ty][tx] = getBiome(elevation, moisture);
    }
  }

  // --- Structure placement ---
  // Use a per-chunk seeded PRNG so structures are deterministic but independent
  // of one another across different chunks.
  const chunkSeed = `${worldSeed}:${chunkX}:${chunkY}`;
  const rng = Alea(chunkSeed);
  const structures: ChunkStructure[] = [];

  const grassCount = countTiles(tiles, TileType.Grass);
  const mountainCount = countTiles(tiles, TileType.Mountain);
  const stoneCount = countTiles(tiles, TileType.Stone);

  // Villages: only on flat, grassy terrain
  if (grassCount >= VILLAGE_MIN_GRASS && rng() < VILLAGE_CHANCE) {
    const pos = findClearArea(
      tiles,
      VILLAGE_WIDTH,
      VILLAGE_HEIGHT,
      [TileType.Grass, TileType.Road],
      rng,
    );
    if (pos !== null) {
      stampBuilding(tiles, pos.x, pos.y, VILLAGE_WIDTH, VILLAGE_HEIGHT);
      structures.push({
        id: `village_${chunkX}_${chunkY}`,
        type: 'village',
        x: pos.x,
        y: pos.y,
        width: VILLAGE_WIDTH,
        height: VILLAGE_HEIGHT,
        ownerId: null,
      });
    }
  }

  // Dungeons: appear in mountain or stone areas
  if (
    mountainCount + stoneCount > 300 &&
    rng() < DUNGEON_CHANCE
  ) {
    const pos = findClearArea(
      tiles,
      DUNGEON_WIDTH,
      DUNGEON_HEIGHT,
      [TileType.Mountain, TileType.Stone],
      rng,
    );
    if (pos !== null) {
      stampBuilding(tiles, pos.x, pos.y, DUNGEON_WIDTH, DUNGEON_HEIGHT);
      structures.push({
        id: `dungeon_${chunkX}_${chunkY}`,
        type: 'dungeon_entrance',
        x: pos.x,
        y: pos.y,
        width: DUNGEON_WIDTH,
        height: DUNGEON_HEIGHT,
        ownerId: null,
      });
    }
  }

  return {
    x: chunkX,
    y: chunkY,
    tiles,
    structures,
    generated: true,
  };
}

// ---------------------------------------------------------------------------
// Quick self-test (commented out — uncomment to run ad-hoc via tsx)
// ---------------------------------------------------------------------------
// import { TileType } from '../../shared/types/world.js';
//
// const chunk = generateChunk(42, 0, 0);
// const dist: Record<string, number> = {};
// for (const row of chunk.tiles) {
//   for (const t of row) {
//     const key = TileType[t];
//     dist[key] = (dist[key] ?? 0) + 1;
//   }
// }
// console.log('Tile distribution for chunk (0,0):');
// for (const [name, count] of Object.entries(dist).sort((a, b) => b[1] - a[1])) {
//   const pct = ((count / (64 * 64)) * 100).toFixed(1);
//   console.log(`  ${name.padEnd(12)}: ${count} (${pct}%)`);
// }
// console.log('Structures:', chunk.structures.length);
