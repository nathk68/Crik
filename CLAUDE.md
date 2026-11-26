# Crik - ASCII Art MMO

## Project Overview
Browser-based multiplayer ASCII art game, medieval sandbox theme. Players join instantly (username only), explore a procedurally generated infinite world, fight monsters, build territories, trade, and form guilds. All visuals are ASCII characters rendered on HTML5 Canvas.

## Tech Stack
- **Language**: TypeScript (strict mode, full-stack)
- **Client**: Vite + HTML5 Canvas ASCII renderer, no framework
- **Server**: Node.js + ws (WebSocket) + Express (REST/static)
- **Database**: PostgreSQL (persistent: players, guilds, territories, inventory) via Drizzle ORM
- **Cache/Realtime**: Valkey (Redis fork, BSD license - sessions, world state cache, pub/sub)
- **Testing**: Vitest (unit/integration), Playwright (e2e)
- **Linting**: ESLint + Prettier

## Architecture

### Monorepo Structure
```
src/
  client/          # Browser client
    renderer/      # ASCII Canvas rendering engine
    ui/            # HUD, menus, chat UI (DOM overlays)
    network/       # WebSocket client, message serialization
    game/          # Client-side game loop, input, prediction
    assets/        # ASCII sprite definitions, tile maps
  server/          # Game server
    world/         # Procedural generation, chunk management
    entities/      # Player, monster, NPC, structure logic
    systems/       # ECS-style: combat, movement, economy, territory
    network/       # WebSocket server, message handling, auth
    db/            # Drizzle schema, queries, migrations
  shared/          # Shared between client & server
    types/         # TypeScript interfaces & enums
    constants/     # Game balance values, network config
    utils/         # Pure utility functions
```

### Key Patterns
- **ECS (Entity-Component-System)**: Server game logic uses systems that operate on entities
- **Chunk-based world**: 64x64 tile chunks, procedurally generated with deterministic seeding
- **Client prediction**: Client predicts movement locally, server authoritative
- **Delta updates**: Server sends only changed entities within player's view radius
- **Binary protocol**: MessagePack for WebSocket serialization (compact)

### Path Aliases
- `@shared/*` -> `src/shared/*`
- `@client/*` -> `src/client/*`
- `@server/*` -> `src/server/*`

## Conventions

### Code Style
- Functional over class-based where possible (systems are functions, not classes)
- Explicit return types on exported functions
- No `any` - use `unknown` with type guards
- Barrel exports via index.ts per directory
- Constants in UPPER_SNAKE_CASE, types in PascalCase, functions in camelCase

### Files
- One concept per file, max ~300 lines
- Name files by what they export: `combat-system.ts`, `ascii-renderer.ts`
- Tests mirror source: `src/server/systems/combat.ts` -> `tests/server/systems/combat.test.ts`

### Commits
- Conventional commits: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`
- One logical change per commit

## Agent Routing (for Claude Code)

| Task | Agent | Model |
|------|-------|-------|
| Game design decisions, architecture | planner | opus |
| TypeScript implementation | implementer | sonnet |
| Rendering engine (perf-critical) | implementer | opus |
| WebSocket/networking code | implementer | sonnet |
| World generation algorithms | implementer | opus |
| Unit tests | tester | sonnet |
| E2E tests | tester | sonnet |
| Code review | ecc:typescript-reviewer | sonnet |
| Security review (auth, input) | ecc:security-reviewer | sonnet |
| Performance review (renderer) | ecc:performance-optimizer | opus |
| Database schema/queries | ecc:database-reviewer | sonnet |
| Bug investigation | Explore | sonnet |
| Documentation | memory | haiku |

## Game Balance Reference
See `src/shared/constants/index.ts` for all tuneable values:
- Tick rate: 20/s
- View distance: 40 tiles
- Chunk size: 64x64
- Base HP: 100, ATK: 10, DEF: 5
- Territory flag cost: 500 gold

## Development Commands
```bash
npm run dev          # Start client + server in dev mode
npm run dev:client   # Vite dev server only
npm run dev:server   # Game server with hot reload
npm run build        # Production build
npm run test         # Run tests (watch mode)
npm run test:run     # Run tests once
npm run typecheck    # TypeScript check
npm run lint         # ESLint
```

## Game Design Decisions (locked)
- **Progression**: Skill-based libre (no classes), competences montent a l'usage
- **PvP**: Zones concentriques (safe center → zone rouge full PvP)
- **Acces**: Guest instant (pseudo only) + compte optionnel pour sauvegarder
- **Raids**: Declaration 24h, fenetre 2h, cooldown 72h
- **Economie**: Hotel des ventes (5% tax) + boutiques joueurs + echange direct
- **Monetisation**: Cosmetiques ASCII + pub discrete (banderole), zero P2W
- See `docs/DECISIONS.md` for full rationale.

## Current Phase
**Phase 0 - Foundation**: Project setup, core types, docs. DONE.
**Phase 1 - Core Game Loop** (NEXT):
1. ASCII Renderer prototype (Canvas)
2. World generation (simplex noise, chunks)
3. WebSocket plumbing (join, receive chunks)
4. Movement system (input → server → render)
5. Multi-player (see other players)
6. Monsters + basic combat
7. Chat global
