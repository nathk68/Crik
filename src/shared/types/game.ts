// Core game types

export interface Position {
  x: number;
  y: number;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  health: number;
  maxHealth: number;
  level: number;
  xp: number;
  gold: number;
  guildId: string | null;
  sprite: AsciiSprite;
}

export interface AsciiSprite {
  char: string;      // Main character representation (e.g. "@", "M", "D")
  color: string;     // Hex color
  bgColor?: string;  // Optional background color
}

export interface Entity {
  id: string;
  type: EntityType;
  position: Position;
  sprite: AsciiSprite;
}

export type EntityType = 'player' | 'monster' | 'npc' | 'item' | 'structure';

export interface Item {
  id: string;
  name: string;
  type: ItemType;
  rarity: Rarity;
  stats: Partial<Stats>;
  value: number;
  sprite: AsciiSprite;
}

export type ItemType = 'weapon' | 'armor' | 'consumable' | 'material' | 'decoration' | 'structure';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface Stats {
  attack: number;
  defense: number;
  speed: number;
  hp: number;
}

export interface Guild {
  id: string;
  name: string;
  leaderId: string;
  memberIds: string[];
  allianceIds: string[];
  territoryIds: string[];
}

export interface Territory {
  id: string;
  ownerId: string;
  guildId: string | null;
  center: Position;
  radius: number;
  name: string;
  structures: string[];
}
