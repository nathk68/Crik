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
