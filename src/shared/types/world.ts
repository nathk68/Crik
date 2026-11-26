// World and terrain types

export const CHUNK_SIZE = 64;
export const TILE_SIZE = 1; // Each tile = 1 ASCII char

export enum TileType {
  Grass = 0,
  Water = 1,
  Sand = 2,
  Stone = 3,
  Forest = 4,
  Mountain = 5,
  Road = 6,
  WallStone = 7,
  WallWood = 8,
  Floor = 9,
  Door = 10,
}

export interface Chunk {
  x: number;
  y: number;
  tiles: TileType[][];
  structures: ChunkStructure[];
  generated: boolean;
}

export interface ChunkStructure {
  id: string;
  type: StructureType;
  x: number; // Local position within chunk
  y: number;
  width: number;
  height: number;
  ownerId: string | null;
}

export type StructureType =
  | 'village'
  | 'castle'
  | 'tower'
  | 'market'
  | 'inn'
  | 'dungeon_entrance'
  | 'player_house'
  | 'player_wall'
  | 'player_flag'
  | 'player_shop';

export const TILE_ASCII: Record<TileType, { char: string; color: string }> = {
  [TileType.Grass]: { char: '.', color: '#4a7c4f' },
  [TileType.Water]: { char: '~', color: '#4a8cbf' },
  [TileType.Sand]: { char: ':', color: '#c2b280' },
  [TileType.Stone]: { char: '#', color: '#808080' },
  [TileType.Forest]: { char: 'T', color: '#2d5a27' },
  [TileType.Mountain]: { char: '^', color: '#6b6b6b' },
  [TileType.Road]: { char: '=', color: '#8b7355' },
  [TileType.WallStone]: { char: '█', color: '#696969' },
  [TileType.WallWood]: { char: '▓', color: '#8b6914' },
  [TileType.Floor]: { char: '·', color: '#a0906c' },
  [TileType.Door]: { char: '▯', color: '#8b4513' },
};

// ---------------------------------------------------------------------------
// Rich tile rendering configuration for the dense ASCII renderer.
// Each tile type maps to a set of characters, colors, and behaviour flags
// that produce organic, varied terrain when rendered as a sub-grid of
// characters per game tile.
// ---------------------------------------------------------------------------

export interface TileRenderConfig {
  /** Possible characters for this tile (randomly picked per sub-cell). */
  chars: string[];
  /** Base foreground colors (randomly picked per sub-cell). */
  colors: string[];
  /** Optional background tint for depth. */
  bgColor?: string;
  /** Fraction of sub-cells that get a visible character (0-1). */
  density: number;
  /** Whether the tile animates over time (water, lava). */
  animated?: boolean;
  /** Per-frame probability of a sparkle appearing on a sub-cell. */
  sparkleChance: number;
}

export const TILE_RENDER: Record<TileType, TileRenderConfig> = {
  [TileType.Grass]: {
    chars: [',', '.', "'", '"', ';', '`', ',', '.', "'", ';'],
    colors: ['#2d5a27', '#3a6b34', '#4a7c4f', '#3d6b3d', '#2a5425', '#4e8a52', '#356b30', '#417a3e'],
    bgColor: '#0b1a0b',
    density: 0.85,
    sparkleChance: 0.003,
  },
  [TileType.Water]: {
    chars: ['~', '~', '-', '.', '~', '-', '~', '.'],
    colors: ['#2a5a8c', '#3a7cbf', '#4a8cbf', '#5a9ccf', '#1a4a7c', '#3068a0'],
    bgColor: '#081828',
    density: 0.92,
    animated: true,
    sparkleChance: 0.008,
  },
  [TileType.Sand]: {
    chars: [':', '.', ',', ',', '.', ':'],
    colors: ['#c2b280', '#b8a870', '#d4c494', '#a89860', '#bfae78', '#ccbc88'],
    bgColor: '#1a1508',
    density: 0.7,
    sparkleChance: 0.001,
  },
  [TileType.Stone]: {
    chars: ['#', '#', '%', '=', '#', '%'],
    colors: ['#606060', '#707070', '#808080', '#555555', '#686868', '#787878'],
    bgColor: '#121212',
    density: 0.95,
    sparkleChance: 0,
  },
  [TileType.Forest]: {
    chars: ['T', 't', '|', '|', 'Y', 'f', 'T', '|', 't', '|'],
    colors: ['#1a4a1a', '#2d5a27', '#1e5020', '#3a6b34', '#0d3a0d', '#245a24', '#184818'],
    bgColor: '#060e06',
    density: 0.95,
    sparkleChance: 0.002,
  },
  [TileType.Mountain]: {
    chars: ['^', '^', '/', '\\', 'A', '^', '/', '\\'],
    colors: ['#5a5a5a', '#6b6b6b', '#7a7a7a', '#4a4a4a', '#8a8a8a', '#636363'],
    bgColor: '#0e0e0e',
    density: 0.9,
    sparkleChance: 0,
  },
  [TileType.Road]: {
    chars: ['=', '-', '-', '=', '.', '-'],
    colors: ['#6b5535', '#7a6345', '#8b7355', '#5c4525', '#74593d', '#83694d'],
    bgColor: '#100c06',
    density: 0.8,
    sparkleChance: 0,
  },
  [TileType.WallStone]: {
    chars: ['#', '#', '#', '%', '#'],
    colors: ['#696969', '#5a5a5a', '#787878', '#636363', '#6f6f6f'],
    bgColor: '#141414',
    density: 1.0,
    sparkleChance: 0,
  },
  [TileType.WallWood]: {
    chars: ['#', '|', '=', '#', '|'],
    colors: ['#8b6914', '#7a5c10', '#9b7924', '#6b5010', '#8a681a'],
    bgColor: '#140e04',
    density: 1.0,
    sparkleChance: 0,
  },
  [TileType.Floor]: {
    chars: ['.', '.', ',', '.', ','],
    colors: ['#a0906c', '#90805c', '#b0a07c', '#988868', '#a89874'],
    bgColor: '#121008',
    density: 0.6,
    sparkleChance: 0,
  },
  [TileType.Door]: {
    chars: ['[', ']', '|', '[', ']'],
    colors: ['#8b4513', '#7a3a0f', '#9b5523', '#6b3510', '#8a441a'],
    bgColor: '#140a04',
    density: 1.0,
    sparkleChance: 0,
  },
};
