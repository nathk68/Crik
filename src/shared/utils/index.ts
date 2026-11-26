// Shared utility functions

import type { Position } from '../types/game.js';
import { WORLD } from '../constants/index.js';

export function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function worldToChunk(pos: Position): { cx: number; cy: number } {
  return {
    cx: Math.floor(pos.x / WORLD.CHUNK_SIZE),
    cy: Math.floor(pos.y / WORLD.CHUNK_SIZE),
  };
}

export function distance(a: Position, b: Position): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

export function manhattanDistance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function generateId(): string {
  return crypto.randomUUID();
}
