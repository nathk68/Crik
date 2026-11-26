/**
 * EntityManager: simple ECS (Entity-Component-System) storage layer.
 *
 * Entities are numeric IDs for performance. Components are stored as
 * separate Maps keyed by EntityId so systems can iterate only the data
 * they care about.
 */

import type { MonsterType } from '../world/spawn.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

export type EntityId = number;

export interface PositionComponent {
  x: number;
  y: number;
}

export interface VelocityComponent {
  dx: number;
  dy: number;
}

export interface HealthComponent {
  current: number;
  max: number;
}

export interface CombatComponent {
  attack: number;
  defense: number;
  lastAttackTick: number;
}

export interface SpriteComponent {
  char: string;
  color: string;
}

export interface PlayerComponent {
  sessionId: string;
  name: string;
  gold: number;
  xp: number;
  level: number;
}

export interface MonsterComponent {
  type: MonsterType;
  aggroRange: number;
  homeX: number;
  homeY: number;
  lootGold: number;
}

export interface NetworkSyncComponent {
  dirty: boolean;
}

/** Map of component name to its data type. */
export interface ComponentTypeMap {
  position: PositionComponent;
  velocity: VelocityComponent;
  health: HealthComponent;
  combat: CombatComponent;
  sprite: SpriteComponent;
  player: PlayerComponent;
  monster: MonsterComponent;
  networkSync: NetworkSyncComponent;
}

export type ComponentName = keyof ComponentTypeMap;

// ---------------------------------------------------------------------------
// EntityManager
// ---------------------------------------------------------------------------

export class EntityManager {
  private nextId: EntityId = 1;

  /** All live entity IDs. */
  private readonly entities = new Set<EntityId>();

  /** Component stores keyed by component name. */
  private readonly stores: {
    [K in ComponentName]: Map<EntityId, ComponentTypeMap[K]>;
  } = {
    position: new Map(),
    velocity: new Map(),
    health: new Map(),
    combat: new Map(),
    sprite: new Map(),
    player: new Map(),
    monster: new Map(),
    networkSync: new Map(),
  };

  /** Bidirectional lookup: session <-> entity. */
  private readonly sessionToEntity = new Map<string, EntityId>();
  private readonly entityToSession = new Map<EntityId, string>();

  // -----------------------------------------------------------------------
  // Entity lifecycle
  // -----------------------------------------------------------------------

  createEntity(): EntityId {
    const id = this.nextId++;
    this.entities.add(id);
    return id;
  }

  destroyEntity(id: EntityId): void {
    if (!this.entities.has(id)) return;

    // Remove from all component stores
    for (const storeName of Object.keys(this.stores) as ComponentName[]) {
      this.stores[storeName].delete(id);
    }

    // Clean up session mapping
    const sessionId = this.entityToSession.get(id);
    if (sessionId !== undefined) {
      this.sessionToEntity.delete(sessionId);
      this.entityToSession.delete(id);
    }

    this.entities.delete(id);
  }

  entityExists(id: EntityId): boolean {
    return this.entities.has(id);
  }

  // -----------------------------------------------------------------------
  // Component access
  // -----------------------------------------------------------------------

  addComponent<K extends ComponentName>(
    entityId: EntityId,
    name: K,
    data: ComponentTypeMap[K],
  ): void {
    if (!this.entities.has(entityId)) {
      throw new Error(`Entity ${entityId} does not exist`);
    }
    (this.stores[name] as Map<EntityId, ComponentTypeMap[K]>).set(entityId, data);
  }

  getComponent<K extends ComponentName>(
    entityId: EntityId,
    name: K,
  ): ComponentTypeMap[K] | undefined {
    return (this.stores[name] as Map<EntityId, ComponentTypeMap[K]>).get(entityId);
  }

  hasComponent(entityId: EntityId, name: ComponentName): boolean {
    return this.stores[name].has(entityId);
  }

  removeComponent(entityId: EntityId, name: ComponentName): void {
    this.stores[name].delete(entityId);
  }

  /**
   * Return all entity IDs that possess every specified component.
   */
  getEntitiesWithComponents(...names: ComponentName[]): EntityId[] {
    if (names.length === 0) return [...this.entities];

    // Start from the smallest store for efficiency
    let smallest: ComponentName = names[0];
    let smallestSize = this.stores[names[0]].size;
    for (let i = 1; i < names.length; i++) {
      const size = this.stores[names[i]].size;
      if (size < smallestSize) {
        smallest = names[i];
        smallestSize = size;
      }
    }

    const result: EntityId[] = [];
    for (const entityId of this.stores[smallest].keys()) {
      if (!this.entities.has(entityId)) continue;
      let hasAll = true;
      for (const name of names) {
        if (name === smallest) continue;
        if (!this.stores[name].has(entityId)) {
          hasAll = false;
          break;
        }
      }
      if (hasAll) result.push(entityId);
    }

    return result;
  }

  /** Get all live entity IDs. */
  getAllEntities(): ReadonlySet<EntityId> {
    return this.entities;
  }

  // -----------------------------------------------------------------------
  // Session <-> Entity mapping
  // -----------------------------------------------------------------------

  linkSession(sessionId: string, entityId: EntityId): void {
    this.sessionToEntity.set(sessionId, entityId);
    this.entityToSession.set(entityId, sessionId);
  }

  unlinkSession(sessionId: string): void {
    const entityId = this.sessionToEntity.get(sessionId);
    if (entityId !== undefined) {
      this.entityToSession.delete(entityId);
    }
    this.sessionToEntity.delete(sessionId);
  }

  getEntityForSession(sessionId: string): EntityId | undefined {
    return this.sessionToEntity.get(sessionId);
  }

  getSessionForEntity(entityId: EntityId): string | undefined {
    return this.entityToSession.get(entityId);
  }
}
