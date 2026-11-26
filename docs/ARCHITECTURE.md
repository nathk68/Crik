# Crik - Architecture Technique

## Vue d'ensemble

```
              [Navigateur]
                  |
         [Vite Dev / CDN]
                  |
     [HTML5 Canvas + DOM overlays]
         [WebSocket Client]
                  |
              [ws / wss]
                  |
         [Node.js GameServer]
         ├── Express (REST/static)
         ├── ws (WebSocket)
         ├── GameLoop (20 tick/s)
         ├── ECS Systems Pipeline
         ├── WorldManager (chunks)
         └── ConnectionManager
                  |
         ┌───────┴───────┐
     [Redis]        [PostgreSQL]
     (cache,         (persistence,
      sessions,       players,
      pub/sub)        chunks,
                      guilds)
```

## Server - Game Loop (50ms budget par tick)

| # | System | Budget | Role |
|---|--------|--------|------|
| 1 | InputSystem | ~1ms | Process buffered client inputs, validate, apply |
| 2 | AISystem | ~3ms | Monster/NPC behavior trees (hot chunks only) |
| 3 | MovementSystem | ~2ms | Apply velocities, collision detection |
| 4 | CombatSystem | ~2ms | Resolve attacks, damage, range checks |
| 5 | DeathSystem | ~0.5ms | Loot drops, XP awards, respawn timers |
| 6 | SpawnSystem | ~1ms | Respawn monsters, dead players |
| 7 | ExpirySystem | ~0.5ms | Remove timed-out entities |
| 8 | ChunkManagementSystem | ~1ms | Load/unload chunks par proximite joueurs |
| 9 | NetworkSyncSystem | ~5ms | Delta compression, batched sends |
| 10 | PersistenceSystem | ~0ms | Async DB writes toutes les 15s |

**Total: ~16ms / 50ms = 32% utilisation, 68% headroom**

## ECS - Components

Components stockes en `Map<number, T>` (entity ID numerique uint32):
- `position`, `velocity`, `health`, `combat`, `sprite`
- `player`, `monster`, `npc`, `inventory`
- `structure`, `territory`, `expiry`, `aiState`, `networkSync`

## Chunk Lifecycle

```
[Not Generated] → generate() → [Hot: en memoire, ticked]
                                    ↓ (60s sans joueur)
                              [Warm: en memoire, pas ticked]
                                    ↓ (300s sans joueur)
                              [Cold: evicte vers Redis]
                                    ↓ (TTL Redis 1h)
                              [Persisted: PostgreSQL only]
```

## Network Protocol

- Format: MessagePack (positional, pas de noms de champs)
- Compression: ~85% plus compact que JSON
- Delta sync: bitmask pour champs changes, spawn/despawn pour entites
- Interest management: Spatial hash grid (cellSize = VIEW_DISTANCE)

## Scaling Phases

| Phase | Joueurs | Infra | Cout |
|-------|---------|-------|------|
| 1 | 100 concurrent | 1 process Node.js + PostgreSQL | ~$0 (dev local) |
| 2 | 1000 concurrent | 2-4 instances + Redis + PgBouncer | ~$100/mois |
| 3 | 3000+ concurrent | 6 instances + Redis Cluster + PG replicas | ~$315/mois |

## ADRs

- **ADR-001**: Raw `ws` au lieu de Colyseus (controle total du game loop)
- **ADR-002**: MessagePack au lieu de JSON (70-85% plus compact)
- **ADR-003**: ECS custom au lieu de bitecs/ecsy (TypeScript DX, simplicite)
- **ADR-004**: Partitioning par regions 16x16 chunks pour multi-instance

## Securite

- Server autoritaire (toute logique server-side)
- Rate limiting par type de message (token bucket)
- Validation d'inputs stricte (MessageValidator)
- Anti-speed hack (cooldown movement server-side)
- Origin check WebSocket, TLS en prod, heartbeat 10s
