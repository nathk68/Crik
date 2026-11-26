/**
 * CombatSystem: resolves queued attacks, applies damage, and handles death.
 *
 * Attacks are queued by InputSystem (player actions) and AISystem (monster
 * aggro), then resolved in bulk once per tick. This prevents ordering issues
 * and allows both sides of a fight to act in the same tick.
 */

import { PLAYER, GAME } from '../../shared/constants/index.js';
import { distance } from '../../shared/utils/index.js';
import type {
  EntityManager,
  EntityId,
} from '../entities/entity-manager.js';
import type { ConnectionManager } from '../network/connection-manager.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PendingAttack {
  attackerId: EntityId;
  targetId: EntityId;
}

export interface DeathEvent {
  entityId: EntityId;
  killedByEntityId: EntityId;
}

// ---------------------------------------------------------------------------
// CombatSystem
// ---------------------------------------------------------------------------

export class CombatSystem {
  private readonly attackQueue: PendingAttack[] = [];
  private readonly recentDeaths: DeathEvent[] = [];

  /** Minimum ticks between attacks for the same entity. */
  private static readonly ATTACK_COOLDOWN_TICKS = 10; // 0.5s at 20 tps

  /**
   * Queue an attack to be resolved this tick.
   */
  queueAttack(attackerId: EntityId, targetId: EntityId): void {
    this.attackQueue.push({ attackerId, targetId });
  }

  /**
   * Return and clear the list of entities that died this tick.
   * Consumed by SpawnSystem for respawn logic.
   */
  consumeDeaths(): DeathEvent[] {
    const deaths = [...this.recentDeaths];
    this.recentDeaths.length = 0;
    return deaths;
  }

  /**
   * Resolve all pending attacks for this tick.
   */
  update(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    currentTick: number,
  ): void {
    for (const { attackerId, targetId } of this.attackQueue) {
      this.resolveAttack(entityManager, connectionManager, attackerId, targetId, currentTick);
    }

    this.attackQueue.length = 0;
  }

  // -----------------------------------------------------------------------
  // Internal
  // -----------------------------------------------------------------------

  private resolveAttack(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    attackerId: EntityId,
    targetId: EntityId,
    currentTick: number,
  ): void {
    // Validate both entities still exist
    if (!entityManager.entityExists(attackerId) || !entityManager.entityExists(targetId)) return;

    // Require position, combat, and health on both
    const attackerPos = entityManager.getComponent(attackerId, 'position');
    const targetPos = entityManager.getComponent(targetId, 'position');
    const attackerCombat = entityManager.getComponent(attackerId, 'combat');
    const targetCombat = entityManager.getComponent(targetId, 'combat');
    const targetHealth = entityManager.getComponent(targetId, 'health');

    if (!attackerPos || !targetPos || !attackerCombat || !targetCombat || !targetHealth) return;

    // Attack cooldown
    if (currentTick - attackerCombat.lastAttackTick < CombatSystem.ATTACK_COOLDOWN_TICKS) return;

    // Range check (melee = 2 tiles)
    if (distance(attackerPos, targetPos) > 2) return;

    // Calculate damage with variance
    const rawDamage = attackerCombat.attack - targetCombat.defense;
    const variance = Math.floor(Math.random() * 7) - 3; // -3 to +3
    const finalDamage = Math.max(1, rawDamage + variance);

    // Apply damage
    targetHealth.current -= finalDamage;
    attackerCombat.lastAttackTick = currentTick;

    // Mark both entities dirty for network sync
    const attackerSync = entityManager.getComponent(attackerId, 'networkSync');
    const targetSync = entityManager.getComponent(targetId, 'networkSync');
    if (attackerSync) attackerSync.dirty = true;
    if (targetSync) targetSync.dirty = true;

    // Broadcast damage event to nearby players
    connectionManager.broadcastToNearby(
      targetPos,
      GAME.VIEW_DISTANCE,
      {
        type: 'damage',
        payload: {
          targetId: String(targetId),
          amount: finalDamage,
        },
      },
      entityManager,
    );

    // Handle death
    if (targetHealth.current <= 0) {
      this.handleDeath(entityManager, connectionManager, attackerId, targetId);
    }
  }

  private handleDeath(
    entityManager: EntityManager,
    connectionManager: ConnectionManager,
    killerId: EntityId,
    victimId: EntityId,
  ): void {
    const victimPos = entityManager.getComponent(victimId, 'position');

    // Broadcast death event
    if (victimPos) {
      connectionManager.broadcastToNearby(
        victimPos,
        GAME.VIEW_DISTANCE,
        {
          type: 'death',
          payload: { entityId: String(victimId) },
        },
        entityManager,
      );
    }

    // Award XP and gold to killer if the killer is a player
    const killerPlayer = entityManager.getComponent(killerId, 'player');
    const victimMonster = entityManager.getComponent(victimId, 'monster');

    if (killerPlayer && victimMonster) {
      // Award gold
      killerPlayer.gold += victimMonster.lootGold;

      // Award XP based on monster type
      const xpReward = this.getMonsterXp(victimMonster.type);
      killerPlayer.xp += xpReward;

      // Check level up
      const xpNeeded = PLAYER.XP_PER_LEVEL(killerPlayer.level);
      while (killerPlayer.xp >= xpNeeded) {
        killerPlayer.xp -= xpNeeded;
        killerPlayer.level++;
        console.log(
          `[Combat] ${killerPlayer.name} leveled up to ${killerPlayer.level}`,
        );
      }
    }

    // Record the death for SpawnSystem to handle
    this.recentDeaths.push({ entityId: victimId, killedByEntityId: killerId });
  }

  private getMonsterXp(monsterType: string): number {
    switch (monsterType) {
      case 'wolf':
        return 15;
      case 'bandit':
        return 25;
      case 'troll':
        return 50;
      default:
        return 10;
    }
  }
}
