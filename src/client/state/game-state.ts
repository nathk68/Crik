// Client-side game state store.
// Holds all data the client knows about: local player, visible entities,
// loaded terrain chunks. Provides tile lookups across chunk boundaries.

import type { Position, AsciiSprite, EntityType } from '@shared/types/game.js';
import type { TileType } from '@shared/types/world.js';
import { WORLD } from '@shared/constants/index.js';
import { chunkKey } from '@shared/utils/index.js';

/** An entity with enough data for the renderer to draw it. */
export interface RenderableEntity {
  id: string;
  type: EntityType;
  position: Position;
  /** Previous tick position (for interpolation) */
  prevPosition: Position;
  sprite: AsciiSprite;
  name?: string;
  health?: number;
  maxHealth?: number;
}

/** Local player state -- superset of RenderableEntity with player-specific fields. */
export interface LocalPlayer {
  id: string;
  name: string;
  position: Position;
  prevPosition: Position;
  health: number;
  maxHealth: number;
  level: number;
  xp: number;
  gold: number;
  sprite: AsciiSprite;
}

/** Raw chunk tile data as received from the server or generated locally. */
export interface ChunkData {
  chunkX: number;
  chunkY: number;
  tiles: TileType[][];
}

/**
 * Central client state.
 * This is NOT reactive (no signals/observers) -- the game loop reads it directly.
 */
export class GameState {
  localPlayer: LocalPlayer | null = null;

  /** All visible entities keyed by their id. */
  entities: Map<string, RenderableEntity> = new Map();

  /** Loaded terrain chunks keyed by "cx,cy". */
  chunks: Map<string, ChunkData> = new Map();

  /**
   * Look up the tile type at an absolute world position.
   * Returns null if the containing chunk is not loaded.
   */
  getTileAt(worldX: number, worldY: number): TileType | null {
    const cx = Math.floor(worldX / WORLD.CHUNK_SIZE);
    const cy = Math.floor(worldY / WORLD.CHUNK_SIZE);
    const key = chunkKey(cx, cy);
    const chunk = this.chunks.get(key);
    if (!chunk) return null;

    const localX = ((worldX % WORLD.CHUNK_SIZE) + WORLD.CHUNK_SIZE) % WORLD.CHUNK_SIZE;
    const localY = ((worldY % WORLD.CHUNK_SIZE) + WORLD.CHUNK_SIZE) % WORLD.CHUNK_SIZE;

    const row = chunk.tiles[localY];
    if (!row) return null;
    const tile = row[localX];
    return tile !== undefined ? tile : null;
  }

  /**
   * Store a chunk. Overwrites any existing data for that chunk position.
   */
  setChunk(data: ChunkData): void {
    const key = chunkKey(data.chunkX, data.chunkY);
    this.chunks.set(key, data);
  }

  /**
   * Bulk-update entity positions. Copies current position to prevPosition
   * for interpolation, then applies the new position.
   */
  updateEntity(
    id: string,
    type: EntityType,
    position: Position,
    sprite: AsciiSprite,
    name?: string,
    health?: number,
    maxHealth?: number,
  ): void {
    const existing = this.entities.get(id);
    if (existing) {
      existing.prevPosition = { ...existing.position };
      existing.position = { ...position };
      existing.sprite = sprite;
      if (name !== undefined) existing.name = name;
      if (health !== undefined) existing.health = health;
      if (maxHealth !== undefined) existing.maxHealth = maxHealth;
    } else {
      this.entities.set(id, {
        id,
        type,
        position: { ...position },
        prevPosition: { ...position },
        sprite,
        name,
        health,
        maxHealth,
      });
    }
  }

  /**
   * Remove an entity by id.
   */
  removeEntity(id: string): void {
    this.entities.delete(id);
  }

  /**
   * Clear all state (e.g. on disconnect).
   */
  reset(): void {
    this.localPlayer = null;
    this.entities.clear();
    this.chunks.clear();
  }
}
