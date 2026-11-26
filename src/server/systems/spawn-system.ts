/**
 * SpawnSystem: manages monster spawning and respawning.
 *
 * When a chunk becomes "hot" (a player is nearby), the system spawns
 * monsters at the chunk's spawn points. When a monster or player dies,
 * a respawn timer is set and the entity is recreated after the delay.
 */

import { PLAYER, GAME, WORLD } from '../../shared/constants/index.js';
import { chunkKey, worldToChunk } from '../../shared/utils/index.js';
import { getMonsterSpawnPoints, type MonsterType } from '../world/spawn.js';
import { findSpawnPoint } from '../world/spawn.js';
import type { WorldManager } from '../world/world-manager.js';
import type {
  EntityManager,
  EntityId,
} from '../entities/entity-manager.js';
import type { ConnectionManager } from '../network/connection-manager.js';
import type { DeathEvent } from './combat-system.js';

// ---------------------------------------------------------------------------
// Monster stat catalogue
// ---------------------------------------------------------------------------

interface MonsterStats {
  hp: number;
  attack: number;
  defense: number;
  aggroRange: number;
  lootGold: number;
  char: string;
  color: string;
}

const MONSTER_STATS: Record<MonsterType, MonsterStats> = {
  wolf: {
    hp: 30,
    attack: 8,
    defense: 2,
    aggroRange: 10,
    lootGold: 5,
    char: 'w',
    color: '#8B8B83',
  },
  bandit: {
    hp: 50,
    attack: 12,
    defense: 4,
    aggroRange: 12,
    lootGold: 15,
    char: 'b',
    color: '#CD3333',
  },
  troll: {
    hp: 120,
    attack: 18,
    defense: 8,
    aggroRange: 8,
    lootGold: 40,
    char: 'T',
    color: '#228B22',
  },
};

// ---------------------------------------------------------------------------
// Respawn timer
// ---------------------------------------------------------------------------

interface RespawnTimer {
  /** Tick at which the entity should respawn. */
  respawnTick: number;
  /** If this was a monster, the info needed to recreate it. */
  monsterType?: MonsterType;
  homeX?: number;
  homeY?: number;
  chunkKeyStr?: string;
  /** If this was a player, the session ID. */
  sessionId?: string;
}

/** Monster respawn delay in ticks (~30 s at 20 tps). */
const MONSTER_RESPAWN_TICKS = 30 * GAME.TICK_RATE;

/** Player respawn delay in ticks. */
const PLAYER_RESPAWN_TICKS = Math.ceil(
  (PLAYER.RESPAWN_TIME_MS / 1000) * GAME.TICK_RATE,
);

// ---------------------------------------------------------------------------
// SpawnSystem
// ---------------------------------------------------------------------------

export class SpawnSystem {
  /** Chunks that have already been populated with monsters. */
  private readonly populatedChunks = new Set<string>();

  /** Pending respawn timers. */
  private readonly respawnQueue: RespawnTimer[] = [];

  /** Entity IDs of monsters per chunk (for density tracking). */
  private readonly monstersByChunk = new Map<string, Set<EntityId>>();

  /** Cached world spawn point (safe zone center). */
  private worldSpawn: { x: number; y: number } | null = null;

  /** Minimum distance from world spawn where monsters can exist. */
  private static readonly SAFE_ZONE_RADIUS = 15;

  /**
   * Main update: spawn monsters in hot chunks, process respawn timers.
   */
  update(
    entityManager: EntityManager,
    worldManager: WorldManager,
    connectionManager: ConnectionManager,
    currentTick: number,
    deaths: DeathEvent[],
  ): void {
    // --- Process deaths and schedule respawns ---
    for (const death of deaths) {
      this.handleDeath(entityManager, connectionManager, worldManager, death, currentTick);
    }

    // --- Activate hot chunks (spawn monsters where players are nearby) ---
    this.activateHotChunks(entityManager, worldManager);

    // --- Process respawn timers ---
    this.processRespawns(entityManager, worldManager, connectionManager, currentTick);
  }

  // -----------------------------------------------------------------------
  // Death handling
  // -----------------------------------------------------------------------

  private handleDeath(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    _worldManager: WorldManager,
    death: DeathEvent,
    currentTick: number,
  ): void {
    const { entityId } = death;

    // Check if it was a monster
    const monsterComp = entityManager.getComponent(entityId, 'monster');
    if (monsterComp) {
      // Remove the monster entity from the chunk tracking
      const key = chunkKey(
        Math.floor(monsterComp.homeX / WORLD.CHUNK_SIZE),
        Math.floor(monsterComp.homeY / WORLD.CHUNK_SIZE),
      );
      const chunkMonsters = this.monstersByChunk.get(key);
      if (chunkMonsters) {
        chunkMonsters.delete(entityId);
      }

      // Schedule respawn
      this.respawnQueue.push({
        respawnTick: currentTick + MONSTER_RESPAWN_TICKS,
        monsterType: monsterComp.type,
        homeX: monsterComp.homeX,
        homeY: monsterComp.homeY,
        chunkKeyStr: key,
      });

      // Destroy the entity
      entityManager.destroyEntity(entityId);
      return;
    }

    // Check if it was a player
    const playerComp = entityManager.getComponent(entityId, 'player');
    if (playerComp) {
      const sessionId = playerComp.sessionId;

      // Schedule player respawn
      this.respawnQueue.push({
        respawnTick: currentTick + PLAYER_RESPAWN_TICKS,
        sessionId,
      });

      // Unlink session and destroy entity
      entityManager.unlinkSession(sessionId);
      entityManager.destroyEntity(entityId);

      // Notify the player
      connectionManager.queueMessage(sessionId, {
        type: 'death',
        payload: { entityId: String(entityId) },
      });

      console.log(`[Spawn] Player ${playerComp.name} died, respawning in ${PLAYER.RESPAWN_TIME_MS}ms`);
      return;
    }

    // Generic entity death: just destroy
    entityManager.destroyEntity(entityId);
  }

  // -----------------------------------------------------------------------
  // Hot chunk activation
  // -----------------------------------------------------------------------

  private activateHotChunks(
    entityManager: EntityManager,
    worldManager: WorldManager,
  ): void {
    const players = entityManager.getEntitiesWithComponents('player', 'position');

    for (const pid of players) {
      const pos = entityManager.getComponent(pid, 'position')!;
      const { cx, cy } = worldToChunk(pos);

      // Check the player's chunk and its immediate neighbours
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const key = chunkKey(cx + dx, cy + dy);
          if (this.populatedChunks.has(key)) continue;

          this.populatedChunks.add(key);

          const chunk = worldManager.getChunk(cx + dx, cy + dy);
          const spawnPoints = getMonsterSpawnPoints(chunk);

          const monsterSet = new Set<EntityId>();
          this.monstersByChunk.set(key, monsterSet);

          // Cache world spawn for safe zone checks
          if (!this.worldSpawn) {
            this.worldSpawn = findSpawnPoint(worldManager);
          }

          for (const sp of spawnPoints) {
            // Don't spawn monsters inside the safe zone around world spawn
            const dxs = sp.position.x - this.worldSpawn.x;
            const dys = sp.position.y - this.worldSpawn.y;
            if (Math.sqrt(dxs * dxs + dys * dys) < SpawnSystem.SAFE_ZONE_RADIUS) {
              continue;
            }

            const monsterId = this.spawnMonster(
              entityManager,
              sp.monsterType,
              sp.position.x,
              sp.position.y,
            );
            monsterSet.add(monsterId);
          }

          if (spawnPoints.length > 0) {
            console.log(
              `[Spawn] Activated chunk ${key}: spawned ${spawnPoints.length} monsters`,
            );
          }
        }
      }
    }
  }

  // -----------------------------------------------------------------------
  // Respawn processing
  // -----------------------------------------------------------------------

  private processRespawns(
    entityManager: EntityManager,
    worldManager: WorldManager,
    connectionManager: ConnectionManager,
    currentTick: number,
  ): void {
    // Process in reverse so we can splice without index shifting
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const timer = this.respawnQueue[i];
      if (currentTick < timer.respawnTick) continue;

      // Remove from queue
      this.respawnQueue.splice(i, 1);

      if (timer.monsterType !== undefined && timer.homeX !== undefined && timer.homeY !== undefined) {
        // Monster respawn
        const monsterId = this.spawnMonster(
          entityManager,
          timer.monsterType,
          timer.homeX,
          timer.homeY,
        );

        // Track in chunk
        if (timer.chunkKeyStr) {
          let monsterSet = this.monstersByChunk.get(timer.chunkKeyStr);
          if (!monsterSet) {
            monsterSet = new Set();
            this.monstersByChunk.set(timer.chunkKeyStr, monsterSet);
          }
          monsterSet.add(monsterId);
        }
      } else if (timer.sessionId) {
        // Player respawn
        this.respawnPlayer(entityManager, worldManager, connectionManager, timer.sessionId);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Entity creation helpers
  // -----------------------------------------------------------------------

  spawnMonster(
    entityManager: EntityManager,
    type: MonsterType,
    x: number,
    y: number,
  ): EntityId {
    const stats = MONSTER_STATS[type];
    const id = entityManager.createEntity();

    entityManager.addComponent(id, 'position', { x, y });
    entityManager.addComponent(id, 'velocity', { dx: 0, dy: 0 });
    entityManager.addComponent(id, 'health', { current: stats.hp, max: stats.hp });
    entityManager.addComponent(id, 'combat', { attack: stats.attack, defense: stats.defense, lastAttackTick: 0 });
    entityManager.addComponent(id, 'sprite', { char: stats.char, color: stats.color });
    entityManager.addComponent(id, 'monster', {
      type,
      aggroRange: stats.aggroRange,
      homeX: x,
      homeY: y,
      lootGold: stats.lootGold,
    });
    entityManager.addComponent(id, 'networkSync', { dirty: true });

    return id;
  }

  /**
   * Create (or recreate) a player entity at the world spawn point.
   * Returns the entity ID.
   */
  spawnPlayer(
    entityManager: EntityManager,
    worldManager: WorldManager,
    sessionId: string,
    name: string,
  ): EntityId {
    const spawn = findSpawnPoint(worldManager);
    const id = entityManager.createEntity();

    entityManager.addComponent(id, 'position', { x: spawn.x, y: spawn.y });
    entityManager.addComponent(id, 'velocity', { dx: 0, dy: 0 });
    entityManager.addComponent(id, 'health', { current: PLAYER.BASE_HP, max: PLAYER.BASE_HP });
    entityManager.addComponent(id, 'combat', {
      attack: PLAYER.BASE_ATTACK,
      defense: PLAYER.BASE_DEFENSE,
      lastAttackTick: 0,
    });
    entityManager.addComponent(id, 'sprite', { char: '@', color: '#FFD700' });
    entityManager.addComponent(id, 'player', {
      sessionId,
      name,
      gold: 0,
      xp: 0,
      level: 1,
    });
    entityManager.addComponent(id, 'networkSync', { dirty: true });

    entityManager.linkSession(sessionId, id);

    return id;
  }

  private respawnPlayer(
    entityManager: EntityManager,
    worldManager: WorldManager,
    connectionManager: ConnectionManager,
    sessionId: string,
  ): void {
    const session = connectionManager.getSession(sessionId);
    if (!session) return; // Player disconnected before respawning

    const name = session.name;
    const entityId = this.spawnPlayer(entityManager, worldManager, sessionId, name);

    const pos = entityManager.getComponent(entityId, 'position')!;

    // Notify the player they have respawned
    connectionManager.queueMessage(sessionId, {
      type: 'spawn',
      payload: {
        entity: {
          id: String(entityId),
          type: 'player',
          position: { x: pos.x, y: pos.y },
          sprite: { char: '@', color: '#FFD700' },
          name,
          health: PLAYER.BASE_HP,
          maxHealth: PLAYER.BASE_HP,
        },
      },
    });

    console.log(`[Spawn] Player ${name} respawned at (${pos.x}, ${pos.y})`);
  }
}
