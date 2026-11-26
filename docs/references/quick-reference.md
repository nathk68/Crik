# ASCII MMO Game - Technology Stack Quick Reference
# Research Date: 2026-11-26

---

## 1. FRONTEND: ASCII Rendering

### Recommendation: Canvas 2D (custom renderer) + rot.js for roguelike utilities

**Decision rationale:**
- DOM text is crisp but cannot handle thousands of tile updates per tick at 60fps
- Canvas 2D with fillText per-cell is the proven MMO path; skip unchanged tiles on each frame
- WebGL is 4-10x faster than Canvas but adds complexity; defer unless profiling shows Canvas is the bottleneck
- rot.js (TypeScript-native, BSD) gives you a Canvas display, FOV, pathfinding, and map gen for free

**Rendering pipeline:**
1. Canvas 2D display (via rot.js Display or custom)
2. Dirty-cell tracking: only redraw changed tiles each frame
3. Off-screen canvas for static layers (background terrain)
4. requestAnimationFrame loop, 60fps client-side

**rot.js key facts:**
- npm: `rot-js`
- TypeScript-first, canvas-based output, no dependencies
- Includes: RNG, map generation, FOV, lighting, pathfinding, turn scheduling
- Good for single-player; pair with Colyseus for multiplayer state sync

**Alternatives:**
- PixiJS: pure WebGL renderer, handles 10,000+ sprites, no built-in tilemap; good for high-entity-count ASCII
- Phaser 3: full game engine with integrated tilemap support; heavier but batteries-included

---

## 2. BACKEND: WebSocket Game Server

### Recommendation: Colyseus (Node.js/TypeScript) with uWebSockets.js transport

**Decision rationale:**
- Colyseus is TypeScript-first, room-based, authoritative server model
- uWebSockets.js transport: ~2M msg/s vs ~100K msg/s for Socket.IO; Colyseus officially supports it
- Built-in matchmaking, state sync via @colyseus/schema, monitor dashboard, load testing tool
- Scales 10 → 10,000+ CCU via RedisPresence + RedisDriver for horizontal multi-process deployment
- MIT license, self-hostable, no per-player cost

**Tick rate:**
- MMO/Action RPG: 20-30 ticks/second (server authoritative loop)
- Send delta snapshots, not full state, every tick
- Spatial partitioning (quadtree or grid zones) to broadcast only to nearby players

**Alternatives:**
- Nakama (Go core + TS runtime): scored higher on features (accounts, friends, leaderboards built-in), Apache 2.0; more platform adoption, more complex
- Raw uWebSockets.js + custom rooms: maximum performance, no built-in matchmaking
- Socket.IO: easiest DX but 20x slower than uWebSockets.js

**Key packages:**
```
colyseus
@colyseus/uwebsockets-transport
@colyseus/redis-driver
@colyseus/redis-presence
@colyseus/monitor
@colyseus/loadtest
```

---

## 3. DATABASE: Persistence Layer

### Recommendation: PostgreSQL (single region start) → CockroachDB if global scale needed

**Decision rationale:**
- PostgreSQL: fastest single-node writes, lowest operational complexity, mature ecosystem; sufficient for 10K DAU
- CockroachDB: drop-in Postgres-compatible, auto horizontal sharding, linear scaling to 256+ nodes; adds 1-5ms consensus latency per write transaction
- For 10K DAU, PostgreSQL with read replicas + connection pooler (PgBouncer/Neon) is the right starting point
- CockroachDB makes sense at 100K+ DAU or if multi-region geo-distribution is required

**Schema strategy:**
- Players, inventory, economy: PostgreSQL relational tables
- World chunk metadata (seed, biome, generated=true/false): PostgreSQL
- Actual chunk tile data: store compressed JSON blobs in Postgres or offload to object storage (S3/R2)

**ORM recommendation:** Drizzle ORM (TypeScript-first, lightweight, Postgres dialect)

---

## 4. REAL-TIME LAYER: Session & State Cache

### Recommendation: Valkey (Redis-compatible, BSD license, 8% faster than Redis OSS)

**Decision rationale:**
- Valkey is the Linux Foundation fork of Redis 7.2 (last BSD-licensed Redis)
- 8% higher ops/sec, ~22% lower p99 latency, ~20% less memory than Redis OSS in benchmarks
- Full API compatibility: all Redis commands work, Colyseus RedisPresence/RedisDriver work unchanged
- AWS ElastiCache defaults to Valkey for new instances since 2024
- 300% improvement in TLS accept rate — critical for fan-out reconnect storms

**Use cases in this stack:**
- Colyseus presence tracking across server processes (which room is on which process)
- Colyseus driver for cross-process room routing
- Player session tokens / auth state
- Real-time leaderboards (sorted sets)
- Pub/sub for cross-server world event broadcasts (territory captures, server-wide events)
- Rate limiting

---

## 5. WORLD GENERATION: Chunk-Based Procedural

### Recommendation: simplex-noise + seeded PRNG per world seed

**Key principles:**
- Deterministic: given (worldSeed, chunkX, chunkZ), always generate the same tiles
- Server generates chunks on first request; persists to DB; never re-generates
- Client receives chunk data from server; does NOT generate independently (anti-cheat)
- Chunk size: 16x16 or 32x32 tiles (classic Minecraft pattern)

**Noise stack:**
```
simplex-noise (npm, 4.0.3, July 2024, TypeScript, 2KB gzipped)
  + alea PRNG for seeded initialization
```

**Generation pipeline:**
1. Player enters chunk boundary
2. Server checks DB: chunk exists? → send stored data
3. If not: generate via simplex noise → persist → send
4. Use multi-octave noise (4-6 octaves) for terrain variety
5. Layer: elevation noise → biome noise → feature placement

**Territory system integration:**
- Chunk ownership stored in DB per chunk (owner_id, captured_at, fortification_level)
- Real-time territory changes broadcast via Valkey pub/sub → Colyseus rooms

---

## 6. SCALABILITY: 10,000+ DAU Architecture

### Target: 10K DAU ≈ ~500-2000 concurrent at peak

**Horizontal scaling pattern:**
```
                    [Load Balancer (nginx/Cloudflare)]
                           |
              [Colyseus Process Pool]
              /      |       |      \
         Room-1   Room-2  Room-3   Room-N
              \      |       |      /
                [Valkey Cluster]
                      |
              [PostgreSQL Primary]
                      |
           [Read Replicas for queries]
```

**Colyseus scaling:**
- RedisPresence: tracks all rooms across all processes
- RedisDriver: routes WebSocket messages cross-process
- @colyseus/loadtest: simulate 10K+ players before deploy

**OS/infra tuning needed:**
- Increase file descriptor limits (each WebSocket = 1 FD)
- uWebSockets.js needs tuned TCP stack for 50K+ connections/core
- Sticky sessions at load balancer (WebSocket connections must land on same process)

**World scaling:**
- Zone/shard by map region: players in region A connect to server cluster A
- Colyseus rooms map 1:1 to world zones

---

## 7. OPEN-SOURCE REFERENCES TO STUDY

| Project | Stack | What to Learn |
|---|---|---|
| [browser-mmo](https://github.com/stuart3190/browser-mmo) | TS, Babylon.js, Fastify, Postgres, Drizzle | World architecture, WebSocket + HTTP split |
| [pokemmo](https://github.com/beater-studios/pokemmo) | TS, Pixi.js, Node.js, Socket.io | Map instances, JWT auth, chat |
| [0xVector/mmo-rpg](https://github.com/0xVector/mmo-rpg) | TS, browser client + server | Minimal clean reference |
| [ceruleanoak/ascii-roguelike](https://github.com/ceruleanoak/ascii-roguelike) | TS, ASCII, procedural gen | ASCII rendering, combat loop |
| [arifbdjh/multiplayer-game-backend](https://github.com/arifbdjh/multiplayer-game-backend) | React 19, Express 5, Socket.io, Postgres, Redis | Full-stack monorepo with matchmaking |
| rot.js | TS | ASCII display, FOV, pathfinding |

---

## RECOMMENDED FULL STACK SUMMARY

```
Frontend:    Canvas 2D (rot.js Display) + React/Vite shell
             TypeScript, simplex-noise for client-side visual effects only

Game Client: Custom WebSocket client (Colyseus JS SDK)
             Client-side prediction + server reconciliation

Game Server: Colyseus (Node.js/TypeScript)
             uWebSockets.js transport
             20 tick/s authoritative loop
             Spatial zones as Colyseus Rooms

Cache/RT:    Valkey (Redis-compatible)
             Colyseus presence + driver
             Session tokens, leaderboards, pub/sub

Database:    PostgreSQL + Drizzle ORM
             PgBouncer for connection pooling
             Chunk blob storage in Postgres JSONB or S3

World Gen:   simplex-noise + alea (seeded, deterministic)
             Server-only generation, persisted to DB

Infra:       Docker + docker-compose (dev)
             Fly.io or Railway (simple prod) or AWS ECS Fargate (scale)
             Cloudflare for DDoS / CDN of static assets

Monorepo:    pnpm workspaces + Turborepo
             Shared types package (tile enums, protocol messages)
```

---

## SOURCES

- Colyseus framework: https://colyseus.io/framework/
- Colyseus scalability: https://0-15-x.docs.colyseus.io/scalability/
- uWebSockets.js benchmark: https://evilmartians.com/chronicles/choose-your-fighter-benchmarking-5-websocket-servers-for-nodejs
- Valkey vs Redis 2026: https://dev.to/synsun/redis-vs-valkey-in-2026-what-the-license-fork-actually-changed-1kni
- simplex-noise npm: https://www.npmjs.com/package/simplex-noise
- Procedural generation guide 2025: https://generalistprogrammer.com/tutorials/procedural-generation-games-complete-implementation-guide-2025
- Node.js WebSocket architecture: https://dev.to/oluwatosinolamilekan/how-i-architected-a-real-time-gaming-backend-supporting-3000-concurrent-users-with-websockets-4e4o
- Phaser vs PixiJS 2025: https://generalistprogrammer.com/tutorials/phaser-vs-pixijs-renderer-comparison
- Nakama vs Colyseus: https://ossinsight.io/compare/heroiclabs/nakama/colyseus/colyseus
- CockroachDB vs PostgreSQL: https://www.bytebase.com/blog/cockroachdb-vs-postgres/
- Realm MMO loop 2026: https://sorceress.games/blog/realm-how-to-make-an-mmo-browser-server-loop-2026
