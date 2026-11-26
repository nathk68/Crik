/**
 * Biome assignment: maps (elevation, moisture) noise samples to TileType values.
 *
 * Thresholds are intentionally simple constants so they are easy to tune
 * without touching the noise or chunk generation logic.
 */

import { TileType } from '../../shared/types/world.js';

// ---------------------------------------------------------------------------
// Elevation thresholds
// ---------------------------------------------------------------------------
const ELEV_WATER = -0.3;   // Below → deep/shallow water
const ELEV_SAND = -0.1;    // [-0.3, -0.1) → beach sand
const ELEV_STONE = 0.4;    // [0.4,  0.6)  → stone
const ELEV_MOUNTAIN = 0.6; // ≥ 0.6        → mountain

// ---------------------------------------------------------------------------
// Moisture / forest thresholds
// ---------------------------------------------------------------------------
const MOIST_FOREST = 0.3; // Moisture above this produces forest on mid ground
const ELEV_FOREST_MAX = ELEV_STONE; // Forest only appears below stone level

// ---------------------------------------------------------------------------
// Road contour band
// ---------------------------------------------------------------------------
const ROAD_CENTER = 0.1;   // Target elevation contour for roads
const ROAD_TOLERANCE = 0.015; // Half-width of the contour band

/**
 * Return the TileType that best represents a world tile given its noise samples.
 *
 * @param elevation - Elevation noise value, range [-1, 1].
 * @param moisture  - Moisture noise value, range [-1, 1].
 * @returns The appropriate TileType for this combination.
 */
export function getBiome(elevation: number, moisture: number): TileType {
  // --- Water body ---
  if (elevation < ELEV_WATER) {
    return TileType.Water;
  }

  // --- Beach / sand strip ---
  if (elevation < ELEV_SAND) {
    return TileType.Sand;
  }

  // --- Mountain peaks ---
  if (elevation >= ELEV_MOUNTAIN) {
    return TileType.Mountain;
  }

  // --- Rocky stone slopes (below mountain) ---
  if (elevation >= ELEV_STONE) {
    return TileType.Stone;
  }

  // --- Forest (mid-elevation, high moisture) ---
  if (moisture > MOIST_FOREST && elevation < ELEV_FOREST_MAX) {
    return TileType.Forest;
  }

  // --- Road contour ---
  // Dirt roads run along the elevation = ROAD_CENTER contour line.
  if (Math.abs(elevation - ROAD_CENTER) < ROAD_TOLERANCE) {
    return TileType.Road;
  }

  // --- Default: open grassland ---
  return TileType.Grass;
}
