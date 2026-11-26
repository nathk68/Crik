/**
 * WorldManager: server-side cache and access layer for chunks.
 *
 * Responsibilities:
 *   - Lazily generate chunks on first access and cache them in memory.
 *   - Provide single-tile and multi-chunk lookup helpers used by game systems.
 *   - Track which chunks have been modified ("dirty") by player actions.
 *   - Evict chunks that are no longer near any player to bound memory usage.
 *
 * Persistence (database writes) is intentionally deferred — dirty chunks are
 * flagged so a future persistence layer can serialise only what changed.
 */

import type { Position } from '../../shared/types/game.js';
import { Chunk, TileType } from '../../shared/types/world.js';
import { WORLD } from '../../shared/constants/index.js';
import { chunkKey, worldToChunk } from '../../shared/utils/index.js';
import { generateChunk } from './chunk-generator.js';

export class WorldManager {
  /** Loaded chunks keyed by "cx,cy". */
  private readonly chunks = new Map<string, Chunk>();

  /** Set of chunk keys that have unsaved modifications. */
  private readonly dirtyKeys = new Set<string>();

  /** World seed used for deterministic generation. */
  private readonly seed: number;

  constructor(seed: number = WORLD.SEED) {
    this.seed = seed;
  }

  // -------------------------------------------------------------------------
  // Chunk access
  // -------------------------------------------------------------------------

  /**
   * Return the chunk at (cx, cy), generating and caching it if needed.
   */
  getChunk(cx: number, cy: number): Chunk {
    const key = chunkKey(cx, cy);
    let chunk = this.chunks.get(key);
    if (chunk === undefined) {
      chunk = generateChunk(this.seed, cx, cy);
      this.chunks.set(key, chunk);
    }
    return chunk;
  }

  /**
   * Return the TileType at an absolute world position.
   */
  getTile(worldX: number, worldY: number): TileType {
    const size = WORLD.CHUNK_SIZE;
    const cx = Math.floor(worldX / size);
    const cy = Math.floor(worldY / size);
    const chunk = this.getChunk(cx, cy);
    const localX = ((worldX % size) + size) % size;
    const localY = ((worldY % size) + size) % size;
    return chunk.tiles[localY][localX];
  }

  /**
   * Return every chunk within `radius` chunks of the chunk that contains
   * (worldX, worldY).  Useful for sending initial world state to a player.
   *
   * @param worldX  - World X of the reference point (tile units).
   * @param worldY  - World Y of the reference point (tile units).
   * @param radius  - Search radius in chunk units (default: CHUNK_LOAD_RADIUS).
   */
  getChunksAround(
    worldX: number,
    worldY: number,
    radius: number = 2,
  ): Chunk[] {
    const { cx: centerCx, cy: centerCy } = worldToChunk({ x: worldX, y: worldY });
    const result: Chunk[] = [];

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        result.push(this.getChunk(centerCx + dx, centerCy + dy));
      }
    }

    return result;
  }

  // -------------------------------------------------------------------------
  // Mutation tracking
  // -------------------------------------------------------------------------

  /**
   * Overwrite a single tile and mark the containing chunk as dirty.
   */
  setTile(worldX: number, worldY: number, type: TileType): void {
    const size = WORLD.CHUNK_SIZE;
    const cx = Math.floor(worldX / size);
    const cy = Math.floor(worldY / size);
    const chunk = this.getChunk(cx, cy);
    const localX = ((worldX % size) + size) % size;
    const localY = ((worldY % size) + size) % size;
    chunk.tiles[localY][localX] = type;
    this.dirtyKeys.add(chunkKey(cx, cy));
  }

  /**
   * Return and clear the set of dirty chunk keys.
   * Intended to be consumed by a persistence worker.
   */
  flushDirty(): Array<{ key: string; chunk: Chunk }> {
    const dirty: Array<{ key: string; chunk: Chunk }> = [];
    for (const key of this.dirtyKeys) {
      const chunk = this.chunks.get(key);
      if (chunk !== undefined) dirty.push({ key, chunk });
    }
    this.dirtyKeys.clear();
    return dirty;
  }

  /**
   * Whether any chunks have unsaved modifications.
   */
  get hasDirtyChunks(): boolean {
    return this.dirtyKeys.size > 0;
  }

  // -------------------------------------------------------------------------
  // Memory management
  // -------------------------------------------------------------------------

  /**
   * Unload chunks that are farther than `maxDistance` (in chunk units) from
   * every player position.  Dirty chunks are never evicted.
   *
   * @param playerPositions - Current world-coordinate positions of all players.
   * @param maxDistance     - Eviction threshold in chunk units.
   * @returns Number of chunks unloaded.
   */
  unloadDistantChunks(
    playerPositions: Position[],
    maxDistance: number,
  ): number {
    // Pre-compute all player chunk positions once
    const playerChunks = playerPositions.map((p) => worldToChunk(p));

    let unloaded = 0;
    for (const key of this.chunks.keys()) {
      // Dirty chunks are always retained
      if (this.dirtyKeys.has(key)) continue;

      const [cxStr, cyStr] = key.split(',');
      const cx = parseInt(cxStr, 10);
      const cy = parseInt(cyStr, 10);

      // Keep the chunk if any player is close enough
      const nearPlayer = playerChunks.some(
        (pc) =>
          Math.abs(pc.cx - cx) <= maxDistance &&
          Math.abs(pc.cy - cy) <= maxDistance,
      );

      if (!nearPlayer) {
        this.chunks.delete(key);
        unloaded++;
      }
    }

    return unloaded;
  }

  // -------------------------------------------------------------------------
  // Diagnostics
  // -------------------------------------------------------------------------

  /** Number of currently loaded chunks. */
  get loadedChunkCount(): number {
    return this.chunks.size;
  }

  /** Number of chunks with unsaved changes. */
  get dirtyChunkCount(): number {
    return this.dirtyKeys.size;
  }
}
