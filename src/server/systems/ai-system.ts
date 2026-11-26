/**
 * AISystem: simple monster behaviour.
 *
 * Each monster has two modes:
 *   1. **Aggro** -- a player is within aggroRange. Chase and attack.
 *   2. **Idle wander** -- no player nearby. Wander randomly near homeX/homeY.
 *
 * Monsters never stray more than MAX_LEASH tiles from their home position.
 */

import { distance } from '../../shared/utils/index.js';
import type {
  EntityManager,
  EntityId,
  PositionComponent,
} from '../entities/entity-manager.js';
import type { CombatSystem } from './combat-system.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Maximum distance (tiles) a monster can wander from its home. */
const MAX_LEASH = 20;

/** Ticks between idle wander moves (~2 s at 20 tps). */
const WANDER_INTERVAL_TICKS = 40;

/** Ticks between chase moves (~0.3 s at 20 tps). */
const CHASE_INTERVAL_TICKS = 6;

// ---------------------------------------------------------------------------
// AISystem
// ---------------------------------------------------------------------------

export class AISystem {
  /** Per-monster tick counter for movement pacing. */
  private readonly lastMoveTick = new Map<EntityId, number>();

  update(
    entityManager: EntityManager,
    combatSystem: CombatSystem,
    currentTick: number,
  ): void {
    const monsters = entityManager.getEntitiesWithComponents(
      'monster',
      'position',
      'combat',
      'health',
    );

    // Gather all player positions once for proximity checks
    const players = entityManager.getEntitiesWithComponents('player', 'position');
    const playerPositions: Array<{ entityId: EntityId; pos: PositionComponent }> = [];
    for (const pid of players) {
      const pos = entityManager.getComponent(pid, 'position')!;
      playerPositions.push({ entityId: pid, pos });
    }

    for (const monsterId of monsters) {
      const monsterComp = entityManager.getComponent(monsterId, 'monster')!;
      const monsterPos = entityManager.getComponent(monsterId, 'position')!;
      const monsterHealth = entityManager.getComponent(monsterId, 'health')!;

      // Skip dead monsters (they will be cleaned up by SpawnSystem)
      if (monsterHealth.current <= 0) continue;

      // Find nearest player within aggro range
      let nearestPlayer: { entityId: EntityId; pos: PositionComponent } | null = null;
      let nearestDist = Infinity;

      for (const p of playerPositions) {
        const d = distance(monsterPos, p.pos);
        if (d < nearestDist && d <= monsterComp.aggroRange) {
          nearestDist = d;
          nearestPlayer = p;
        }
      }

      if (nearestPlayer) {
        this.chaseAndAttack(
          entityManager,
          combatSystem,
          monsterId,
          monsterPos,
          monsterComp.homeX,
          monsterComp.homeY,
          nearestPlayer,
          nearestDist,
          currentTick,
        );
      } else {
        this.wander(entityManager, monsterId, monsterPos, monsterComp.homeX, monsterComp.homeY, currentTick);
      }
    }
  }

  /**
   * Clean up tracking data when an entity is removed.
   */
  removeEntity(entityId: EntityId): void {
    this.lastMoveTick.delete(entityId);
  }

  // -----------------------------------------------------------------------
  // Behaviours
  // -----------------------------------------------------------------------

  private chaseAndAttack(
    entityManager: EntityManager,
    combatSystem: CombatSystem,
    monsterId: EntityId,
    monsterPos: PositionComponent,
    homeX: number,
    homeY: number,
    target: { entityId: EntityId; pos: PositionComponent },
    dist: number,
    currentTick: number,
  ): void {
    // If in melee range, attack
    if (dist <= 2) {
      combatSystem.queueAttack(monsterId, target.entityId);
    }

    // Chase: move toward the player (rate-limited)
    const lastTick = this.lastMoveTick.get(monsterId) ?? 0;
    if (currentTick - lastTick < CHASE_INTERVAL_TICKS) return;

    // Don't chase beyond leash range
    const distFromHome = distance(monsterPos, { x: homeX, y: homeY });
    if (distFromHome >= MAX_LEASH) return;

    // Move one tile toward target
    const dx = Math.sign(target.pos.x - monsterPos.x);
    const dy = Math.sign(target.pos.y - monsterPos.y);

    // Prefer the axis with greater distance
    const velocity = entityManager.getComponent(monsterId, 'velocity');
    if (velocity) {
      const absDx = Math.abs(target.pos.x - monsterPos.x);
      const absDy = Math.abs(target.pos.y - monsterPos.y);

      if (absDx >= absDy) {
        velocity.dx = dx;
        velocity.dy = 0;
      } else {
        velocity.dx = 0;
        velocity.dy = dy;
      }

      this.lastMoveTick.set(monsterId, currentTick);
    }
  }

  private wander(
    entityManager: EntityManager,
    monsterId: EntityId,
    monsterPos: PositionComponent,
    homeX: number,
    homeY: number,
    currentTick: number,
  ): void {
    const lastTick = this.lastMoveTick.get(monsterId) ?? 0;
    if (currentTick - lastTick < WANDER_INTERVAL_TICKS) return;

    const velocity = entityManager.getComponent(monsterId, 'velocity');
    if (!velocity) return;

    // If too far from home, move back toward it
    const distFromHome = distance(monsterPos, { x: homeX, y: homeY });
    if (distFromHome > MAX_LEASH * 0.75) {
      velocity.dx = Math.sign(homeX - monsterPos.x);
      velocity.dy = 0;
    } else {
      // Random wander: pick a cardinal direction
      const directions = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];
      const pick = directions[Math.floor(Math.random() * directions.length)];
      velocity.dx = pick.dx;
      velocity.dy = pick.dy;
    }

    this.lastMoveTick.set(monsterId, currentTick);
  }
}
