// Game constants

export const GAME = {
  TICK_RATE: 20, // Server ticks per second
  MAX_PLAYERS_PER_INSTANCE: 500,
  VIEW_DISTANCE: 40, // Tiles visible from player center
  CHUNK_LOAD_RADIUS: 2, // Chunks loaded around player
  MAX_NAME_LENGTH: 20,
  MIN_NAME_LENGTH: 2,
} as const;

export const PLAYER = {
  BASE_HP: 100,
  BASE_ATTACK: 10,
  BASE_DEFENSE: 5,
  BASE_SPEED: 5,
  MOVE_COOLDOWN_MS: 150, // Min time between moves
  XP_PER_LEVEL: (level: number) => Math.floor(100 * Math.pow(1.5, level - 1)),
  RESPAWN_TIME_MS: 5000,
} as const;

export const WORLD = {
  SEED: 42,
  CHUNK_SIZE: 64,
  STRUCTURE_DENSITY: 0.02, // % of chunks with structures
  MONSTER_DENSITY: 0.05,
  BIOME_SCALE: 0.005,
} as const;

export const NETWORK = {
  WS_PORT: 3001,
  HTTP_PORT: 3000,
  MAX_MESSAGE_SIZE: 4096,
  HEARTBEAT_INTERVAL_MS: 10000,
  TIMEOUT_MS: 30000,
} as const;

export const TERRITORY = {
  MIN_RADIUS: 5,
  MAX_RADIUS: 50,
  FLAG_COST: 500,
  EXPAND_COST_PER_TILE: 10,
} as const;
