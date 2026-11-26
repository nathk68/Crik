// Network protocol types

import type { Position, AsciiSprite } from './game.js';

// Client -> Server messages
export type ClientMessage =
  | { type: 'join'; payload: { name: string } }
  | { type: 'move'; payload: { direction: Direction } }
  | { type: 'attack'; payload: { targetId: string } }
  | { type: 'chat'; payload: { channel: ChatChannel; message: string; targetId?: string } }
  | { type: 'interact'; payload: { targetId: string } }
  | { type: 'place_structure'; payload: { structureType: string; position: Position } }
  | { type: 'trade_request'; payload: { targetId: string } }
  | { type: 'ping'; payload: { timestamp: number } };

// Server -> Client messages
export type ServerMessage =
  | { type: 'welcome'; payload: { playerId: string; worldSeed: number } }
  | { type: 'world_chunk'; payload: { chunkX: number; chunkY: number; tiles: number[][] } }
  | { type: 'entities_update'; payload: { entities: NetworkEntity[] } }
  | { type: 'player_update'; payload: { id: string; position: Position; health: number } }
  | { type: 'chat_message'; payload: { channel: ChatChannel; sender: string; message: string } }
  | { type: 'damage'; payload: { targetId: string; amount: number } }
  | { type: 'death'; payload: { entityId: string } }
  | { type: 'spawn'; payload: { entity: NetworkEntity } }
  | { type: 'despawn'; payload: { entityId: string } }
  | { type: 'pong'; payload: { timestamp: number } }
  | { type: 'error'; payload: { code: string; message: string } };

export interface NetworkEntity {
  id: string;
  type: string;
  position: Position;
  sprite: AsciiSprite;
  name?: string;
  health?: number;
  maxHealth?: number;
}

export type Direction = 'up' | 'down' | 'left' | 'right';
export type ChatChannel = 'global' | 'local' | 'guild' | 'alliance' | 'trade' | 'whisper';
