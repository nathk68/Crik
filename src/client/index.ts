// Crik - Client Entry Point
// ASCII Art MMO - Medieval Sandbox
//
// Boot flow:
//   1. Show login screen (player name input).
//   2. Attempt WebSocket connection to the game server.
//      - On success:  enter ONLINE mode (server-authoritative).
//      - On failure:  offer "Play Offline (Demo)" fallback.
//   3. Init renderer, camera, game loop.
//   4. Online  : send movement to server, receive authoritative state.
//      Offline : run local world generation and local physics (original demo).

import { AsciiRenderer } from '@client/renderer/ascii-renderer.js';
import { EffectsManager } from '@client/renderer/effects.js';
import { Camera } from '@client/game/camera.js';
import { GameLoop } from '@client/game/game-loop.js';
import { InputHandler } from '@client/game/input-handler.js';
import { GameState } from '@client/state/game-state.js';
import type { RenderableEntity } from '@client/state/game-state.js';
import { WsClient } from '@client/network/ws-client.js';
import { ServerAdapter } from '@client/network/server-adapter.js';
import { ChatUI } from '@client/ui/chat.js';
import { TileType } from '@shared/types/world.js';
import { GAME, PLAYER, WORLD } from '@shared/constants/index.js';

// ---------------------------------------------------------------------------
// Demo world generation  (offline mode only)
// ---------------------------------------------------------------------------

/** Simple seeded pseudo-random number generator (mulberry32). */
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateDemoChunk(
  chunkX: number,
  chunkY: number,
  rng: () => number,
): TileType[][] {
  const tiles: TileType[][] = [];
  for (let ly = 0; ly < WORLD.CHUNK_SIZE; ly++) {
    const row: TileType[] = [];
    for (let lx = 0; lx < WORLD.CHUNK_SIZE; lx++) {
      const wx = chunkX * WORLD.CHUNK_SIZE + lx;
      const wy = chunkY * WORLD.CHUNK_SIZE + ly;
      const v = rng();
      const dist = Math.sqrt(wx * wx + wy * wy);

      let tile: TileType;
      if (dist < 5) {
        tile = TileType.Stone;
      } else if (v < 0.03) {
        tile = TileType.Water;
      } else if (v < 0.08) {
        tile = TileType.Sand;
      } else if (v < 0.15) {
        tile = TileType.Forest;
      } else if (v < 0.18) {
        tile = TileType.Stone;
      } else if (v < 0.20) {
        tile = TileType.Mountain;
      } else if (v < 0.22) {
        tile = TileType.Road;
      } else {
        tile = TileType.Grass;
      }
      row.push(tile);
    }
    tiles.push(row);
  }
  return tiles;
}

function generateDemoEntities(rng: () => number): RenderableEntity[] {
  const entities: RenderableEntity[] = [];
  const monsterNames = ['Goblin', 'Skeleton', 'Slime', 'Rat', 'Wolf'];
  const monsterChars = ['g', 's', 'o', 'r', 'w'];
  const monsterColors = ['#ff6666', '#cccccc', '#66ff66', '#aa8855', '#bbbbbb'];

  for (let i = 0; i < 20; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 10 + rng() * 40;
    const mx = Math.round(Math.cos(angle) * dist);
    const my = Math.round(Math.sin(angle) * dist);
    const typeIdx = Math.floor(rng() * monsterNames.length);
    entities.push({
      id: `monster-${i}`,
      type: 'monster',
      position: { x: mx, y: my },
      prevPosition: { x: mx, y: my },
      sprite: {
        char: monsterChars[typeIdx] ?? 'g',
        color: monsterColors[typeIdx] ?? '#ff6666',
      },
      name: monsterNames[typeIdx],
      health: 20 + Math.floor(rng() * 80),
      maxHealth: 100,
    });
  }

  const npcData = [
    { name: 'Blacksmith', char: 'B', color: '#ff9933', x: 5, y: -3 },
    { name: 'Merchant',   char: 'M', color: '#ffdd44', x: -4, y: 5 },
    { name: 'Guard',      char: 'G', color: '#6699ff', x: 3,  y: 4 },
  ];
  for (const npc of npcData) {
    entities.push({
      id: `npc-${npc.name}`,
      type: 'npc',
      position:     { x: npc.x, y: npc.y },
      prevPosition: { x: npc.x, y: npc.y },
      sprite: { char: npc.char, color: npc.color },
      name: npc.name,
    });
  }

  return entities;
}

// ---------------------------------------------------------------------------
// UI helpers
// ---------------------------------------------------------------------------

/** Overlay factory used for connection status and respawn screen. */
function createOverlay(id: string): HTMLDivElement {
  const el = document.createElement('div');
  el.id = id;
  el.style.cssText = `
    position: fixed; inset: 0; z-index: 200;
    display: flex; align-items: center; justify-content: center;
    background: rgba(10,10,10,0.88);
    font-family: "Courier New", Consolas, monospace;
    color: #c0c0c0;
  `;
  return el;
}

/** Show a dismissible reconnecting overlay. Returns a cleanup function. */
function showReconnectOverlay(message: string): () => void {
  const existing = document.getElementById('reconnect-overlay');
  if (existing) existing.remove();

  const overlay = createOverlay('reconnect-overlay');
  overlay.innerHTML = `
    <div style="text-align: center; padding: 24px; max-width: 360px;">
      <p style="color: #ff9933; font-size: 16px; margin-bottom: 12px;">${message}</p>
      <p style="color: #555; font-size: 13px;">Attempting to reconnect&hellip;</p>
    </div>
  `;
  document.body.appendChild(overlay);
  return () => overlay.remove();
}

/** Show the respawn overlay and return a cleanup function. */
function showDeathOverlay(onRespawn: () => void): () => void {
  const existing = document.getElementById('death-overlay');
  if (existing) existing.remove();

  const overlay = createOverlay('death-overlay');
  overlay.innerHTML = `
    <div style="text-align: center; padding: 24px; max-width: 360px;">
      <p style="color: #ff4444; font-size: 20px; margin-bottom: 16px;">You have died.</p>
      <button
        id="respawn-btn"
        style="
          background: #1a1a1a; border: 1px solid #4a7c4f; color: #4a7c4f;
          font-family: 'Courier New', Consolas, monospace; font-size: 16px;
          padding: 10px 32px; cursor: pointer;
        "
        onmouseover="this.style.background='#4a7c4f'; this.style.color='#0a0a0a';"
        onmouseout="this.style.background='#1a1a1a'; this.style.color='#4a7c4f';"
      >[ Respawn ]</button>
      <p style="color: #555; font-size: 12px; margin-top: 12px;">
        You will respawn at the nearest spawn point.
      </p>
    </div>
  `;
  document.body.appendChild(overlay);
  (document.getElementById('respawn-btn') as HTMLButtonElement).addEventListener(
    'click',
    () => {
      overlay.remove();
      onRespawn();
    },
  );
  return () => overlay.remove();
}

// ---------------------------------------------------------------------------
// Login screen
// ---------------------------------------------------------------------------

/** Returns a promise that resolves once the player submits a valid name. */
function showLoginScreen(statusMessage?: string): Promise<string> {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.id = 'login-overlay';
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 100;
      display: flex; align-items: center; justify-content: center;
      background: #0a0a0a;
      font-family: "Courier New", Consolas, monospace;
      color: #c0c0c0;
    `;

    overlay.innerHTML = `
      <div style="text-align: center; max-width: 480px; padding: 20px;">
        <pre style="color: #4a7c4f; font-size: 14px; line-height: 1.2; margin-bottom: 24px;">
   ____      _  _
  / ___|_ __(_)| | __
 | |   | '__| || |/ /
 | |___| |  | ||   &lt;
  \\____|_|  |_||_|\\_\\
        </pre>
        <p style="color: #808080; margin-bottom: 8px; font-size: 14px;">
          [ ASCII Art MMO - Medieval Sandbox ]
        </p>
        <p style="color: #555555; margin-bottom: 32px; font-size: 12px;">
          A persistent world of text and adventure
        </p>
        ${statusMessage ? `<p style="color:#ff9933; font-size:12px; margin-bottom:16px;">${statusMessage}</p>` : ''}
        <div style="margin-bottom: 16px;">
          <label style="color: #4a8cbf; display: block; margin-bottom: 8px; font-size: 13px;">
            Enter thy name, adventurer:
          </label>
          <input
            id="login-name"
            type="text"
            maxlength="${GAME.MAX_NAME_LENGTH}"
            placeholder="..."
            autocomplete="off"
            style="
              background: #1a1a1a;
              border: 1px solid #333333;
              color: #e0e0e0;
              font-family: 'Courier New', Consolas, monospace;
              font-size: 18px;
              padding: 10px 16px;
              width: 240px;
              text-align: center;
              outline: none;
            "
          />
        </div>
        <button
          id="login-btn"
          style="
            background: #1a1a1a;
            border: 1px solid #4a7c4f;
            color: #4a7c4f;
            font-family: 'Courier New', Consolas, monospace;
            font-size: 16px;
            padding: 10px 32px;
            cursor: pointer;
            transition: background 0.2s, color 0.2s;
          "
          onmouseover="this.style.background='#4a7c4f'; this.style.color='#0a0a0a';"
          onmouseout="this.style.background='#1a1a1a'; this.style.color='#4a7c4f';"
        >
          [ Play ]
        </button>
        <p id="login-error" style="color: #ff4444; margin-top: 12px; font-size: 12px; min-height: 16px;"></p>
        <p style="color: #333333; margin-top: 24px; font-size: 11px;">
          WASD / Arrow Keys to move
        </p>
      </div>
    `;

    document.body.appendChild(overlay);

    const input = document.getElementById('login-name') as HTMLInputElement;
    const btn   = document.getElementById('login-btn') as HTMLButtonElement;
    const error = document.getElementById('login-error') as HTMLParagraphElement;

    input.focus();

    function tryLogin(): void {
      const name = input.value.trim();
      if (name.length < GAME.MIN_NAME_LENGTH) {
        error.textContent = `Name must be at least ${GAME.MIN_NAME_LENGTH} characters.`;
        return;
      }
      if (name.length > GAME.MAX_NAME_LENGTH) {
        error.textContent = `Name must be at most ${GAME.MAX_NAME_LENGTH} characters.`;
        return;
      }
      overlay.remove();
      resolve(name);
    }

    btn.addEventListener('click', tryLogin);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryLogin(); });
  });
}

/**
 * Show a "connecting..." state inside the login overlay and offer a
 * "Play Offline (Demo)" escape hatch after the given timeout.
 *
 * Returns a promise that resolves to true  = online mode approved,
 *                                   false = user chose offline.
 */
function waitForConnectionOrOffline(
  timeoutMs: number,
  connectionPromise: Promise<void>,
): Promise<boolean> {
  return new Promise((resolve) => {
    // Create status overlay (sits on top of canvas, login overlay is gone)
    const overlay = createOverlay('connecting-overlay');
    overlay.style.zIndex = '150';
    overlay.innerHTML = `
      <div style="text-align: center; padding: 24px; max-width: 400px;">
        <p style="color: #4a8cbf; font-size: 16px; margin-bottom: 12px;" id="conn-status">
          Connecting to server&hellip;
        </p>
        <p style="color: #555; font-size: 12px; margin-bottom: 24px;">
          Trying <code style="color:#888;">${buildWsUrl()}</code>
        </p>
        <button
          id="offline-btn"
          style="
            display: none;
            background: #1a1a1a; border: 1px solid #666; color: #aaa;
            font-family: 'Courier New', Consolas, monospace; font-size: 14px;
            padding: 8px 24px; cursor: pointer; margin-top: 8px;
          "
          onmouseover="this.style.borderColor='#4a7c4f'; this.style.color='#4a7c4f';"
          onmouseout="this.style.borderColor='#666'; this.style.color='#aaa';"
        >[ Play Offline (Demo) ]</button>
      </div>
    `;
    document.body.appendChild(overlay);

    const offlineBtn = document.getElementById('offline-btn') as HTMLButtonElement;
    const statusEl   = document.getElementById('conn-status') as HTMLParagraphElement;

    // After timeout, surface the offline button
    const offlineTimer = setTimeout(() => {
      statusEl.textContent = 'Server unreachable.';
      statusEl.style.color = '#ff9933';
      offlineBtn.style.display = 'inline-block';
    }, timeoutMs);

    offlineBtn.addEventListener('click', () => {
      clearTimeout(offlineTimer);
      overlay.remove();
      resolve(false);
    });

    connectionPromise.then(() => {
      clearTimeout(offlineTimer);
      overlay.remove();
      resolve(true);
    }).catch(() => {
      // Connection failed -- show offline button immediately
      clearTimeout(offlineTimer);
      statusEl.textContent = 'Could not connect to server.';
      statusEl.style.color = '#ff4444';
      offlineBtn.style.display = 'inline-block';
      // We do NOT resolve here; the user must click the offline button,
      // or the reconnect timer inside WsClient may eventually succeed.
    });
  });
}

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

function buildWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

// ---------------------------------------------------------------------------
// Shared renderer initialisation
// ---------------------------------------------------------------------------

interface RendererBundle {
  renderer: AsciiRenderer;
  camera:   Camera;
  input:    InputHandler;
  effects:  EffectsManager;
  loop:     GameLoop;
}

function initRenderer(
  canvas: HTMLCanvasElement,
  state: GameState,
  buildLoop: (renderer: AsciiRenderer, camera: Camera, input: InputHandler, effects: EffectsManager) => GameLoop,
): RendererBundle {
  const renderer = new AsciiRenderer();
  renderer.init(canvas);

  const camera = new Camera();
  camera.configure(
    renderer.charWidth,
    renderer.charHeight,
    window.innerWidth,
    window.innerHeight,
  );

  const input = new InputHandler();
  input.attach();

  const effects = new EffectsManager();

  window.addEventListener('resize', () => {
    renderer.resize();
    camera.configure(
      renderer.charWidth,
      renderer.charHeight,
      window.innerWidth,
      window.innerHeight,
    );
    camera.hasMoved = true;
  });

  // Suppress TypeScript unused-variable warning: state is used by buildLoop closure.
  void state;

  const loop = buildLoop(renderer, camera, input, effects);
  return { renderer, camera, input, effects, loop };
}

// ---------------------------------------------------------------------------
// Online game bootstrap
// ---------------------------------------------------------------------------

async function startOnlineGame(
  canvas: HTMLCanvasElement,
  playerName: string,
  adapter: ServerAdapter,
  wsClient: WsClient,
  state: GameState,
): Promise<void> {
  console.log('[Online] Starting online game...');

  effects_addMessage: {
    // We'll set up the effects reference after renderer init below.
    break effects_addMessage;
  }

  let removeReconnectOverlay: (() => void) | null = null;

  // Track when we lose/regain connection so we can show an overlay.
  // WsClient will auto-reconnect; we just need to reflect that in the UI.
  // We monitor `wsClient.connected` inside the game loop update.

  // ---- Renderer setup -------------------------------------------------------
  let effectsRef: EffectsManager | null = null;

  const { input, effects, loop } = initRenderer(
    canvas,
    state,
    (rend, cam, inp, efx) => {
      effectsRef = efx;

      let lastMoveTime = 0;
      let wasConnected = true;

      const gameLoop = new GameLoop(GAME.TICK_RATE, {
        onUpdate(dt: number) {
          void dt; // dt unused in online mode (server drives entity movement)

          const player = state.localPlayer;
          if (!player) return;

          // Connection health check
          const isConnected = wsClient.connected;
          if (wasConnected && !isConnected) {
            removeReconnectOverlay = showReconnectOverlay('Connection lost');
          } else if (!wasConnected && isConnected) {
            if (removeReconnectOverlay) {
              removeReconnectOverlay();
              removeReconnectOverlay = null;
            }
          }
          wasConnected = isConnected;

          // Send movement intent (server will echo position back in entities_update)
          const direction = inp.getDirection();
          const now = performance.now();
          if (direction && now - lastMoveTime >= PLAYER.MOVE_COOLDOWN_MS) {
            adapter.sendMove(direction);
            lastMoveTime = now;
          }

          // Follow camera
          cam.update(player.position.x, player.position.y);

          // Tick effects
          efx.updateEffects(dt);
        },

        onRender(alpha: number) {
          const player = state.localPlayer;
          if (!player) return;

          if (cam.hasMoved) {
            rend.renderTerrain(cam, (x, y) => state.getTileAt(x, y));
            cam.clearMoved();
          }

          rend.blitBackground();

          // Build entity list (local player included)
          const allEntities: RenderableEntity[] = [
            {
              id:           player.id,
              type:         'player',
              position:     player.position,
              prevPosition: player.prevPosition,
              sprite:       player.sprite,
              name:         player.name,
              health:       player.health,
              maxHealth:    player.maxHealth,
            },
            ...state.entities.values(),
          ];

          rend.renderEntities(cam, allEntities, alpha);
          rend.renderEffects(cam, efx.getActiveEffects());
          rend.renderHUD(
            player.name,
            player.health,
            player.maxHealth,
            player.level,
            player.gold,
            gameLoop.fps,
          );
        },
      });

      return gameLoop;
    },
  );

  // Wire damage events to visual effects (once effectsRef is available)
  adapter.onDamage = (targetId, amount) => {
    if (!effectsRef) return;
    const entity = state.entities.get(targetId) ?? (
      state.localPlayer?.id === targetId ? state.localPlayer : null
    );
    if (entity) {
      effectsRef.addDamageNumber(
        entity.position.x,
        entity.position.y - 0.5,
        amount,
        amount > 20,
      );
    }
  };

  // Wire death to respawn overlay
  adapter.onDeath = (entityId) => {
    const lp = state.localPlayer;
    if (!lp || entityId !== lp.id) return;

    loop.stop();
    input.suppress();

    showDeathOverlay(() => {
      // For now, just re-join; server will re-send welcome/spawn
      adapter.connect(playerName).then(() => {
        input.resume();
        effects.addTextEffect(
          lp.position.x,
          lp.position.y - 1,
          'Respawned!',
          '#4a7c4f',
        );
        loop.start();
      }).catch((err: unknown) => {
        console.error('[Online] Respawn connect failed:', err);
      });
    });
  };

  // ---- Chat UI ---------------------------------------------------------------
  const chatUI = new ChatUI();
  chatUI.mount();
  chatUI.addSystemMessage(`Welcome, ${playerName}! Press Enter to chat.`);

  chatUI.setSendHandler((channel, message) => {
    adapter.sendChat(channel, message);
  });

  // Feed incoming chat messages to the UI
  let lastChatCount = 0;
  const originalOnUpdate = loop as unknown as { _onUpdate?: () => void };
  void originalOnUpdate; // keep ref alive

  // Poll adapter.chatMessages for new entries each frame
  const chatPollInterval = setInterval(() => {
    const msgs = adapter.chatMessages;
    while (lastChatCount < msgs.length) {
      chatUI.addMessage(msgs[lastChatCount]);
      lastChatCount++;
    }
  }, 100);

  // Suppress game input when chat is focused
  const chatFocusCheck = setInterval(() => {
    if (chatUI.isFocused) {
      input.suppress();
    } else {
      input.resume();
    }
  }, 50);

  // Cleanup on disconnect (future use)
  void chatPollInterval;
  void chatFocusCheck;

  effects.addTextEffect(0, -1.5, `Welcome, ${playerName}!`, '#4a7c4f');

  loop.start();
  console.log('[Online] Game loop running.');
}

// ---------------------------------------------------------------------------
// Offline (demo) game bootstrap
// ---------------------------------------------------------------------------

function startOfflineGame(
  canvas: HTMLCanvasElement,
  playerName: string,
  state: GameState,
): void {
  console.log('[Offline] Starting demo mode...');

  const rng = mulberry32(WORLD.SEED);

  // Terrain
  const chunkRadius = 2;
  for (let cy = -chunkRadius; cy <= chunkRadius; cy++) {
    for (let cx = -chunkRadius; cx <= chunkRadius; cx++) {
      state.setChunk({ chunkX: cx, chunkY: cy, tiles: generateDemoChunk(cx, cy, rng) });
    }
  }

  // Local player
  state.localPlayer = {
    id:           'local-player',
    name:         playerName,
    position:     { x: 0, y: 0 },
    prevPosition: { x: 0, y: 0 },
    health:       PLAYER.BASE_HP,
    maxHealth:    PLAYER.BASE_HP,
    level:        1,
    xp:           0,
    gold:         50,
    sprite:       { char: '@', color: '#ffffff' },
  };

  // Entities
  const demoEntities = generateDemoEntities(rng);
  for (const entity of demoEntities) {
    state.entities.set(entity.id, entity);
  }

  // Monster wander timers
  const monsterTimers = new Map<string, number>();
  for (const entity of demoEntities) {
    if (entity.type === 'monster') {
      monsterTimers.set(entity.id, Math.random() * 2000);
    }
  }

  const { loop, effects } = initRenderer(
    canvas,
    state,
    (rend, cam, inp, efx) => {
      let lastMoveTime = 0;

      const gameLoop = new GameLoop(GAME.TICK_RATE, {
        onUpdate(dt: number) {
          const player = state.localPlayer;
          if (!player) return;

          const direction = inp.getDirection();
          const now = performance.now();
          if (direction && now - lastMoveTime >= PLAYER.MOVE_COOLDOWN_MS) {
            player.prevPosition = { ...player.position };
            switch (direction) {
              case 'up':    player.position.y -= 1; break;
              case 'down':  player.position.y += 1; break;
              case 'left':  player.position.x -= 1; break;
              case 'right': player.position.x += 1; break;
            }
            lastMoveTime = now;
          }

          // Monster wander
          for (const [id, entity] of state.entities) {
            if (entity.type !== 'monster') continue;
            let timer = monsterTimers.get(id) ?? 0;
            timer -= dt;
            if (timer <= 0) {
              entity.prevPosition = { ...entity.position };
              const dir = Math.floor(Math.random() * 4);
              switch (dir) {
                case 0: entity.position.y -= 1; break;
                case 1: entity.position.y += 1; break;
                case 2: entity.position.x -= 1; break;
                case 3: entity.position.x += 1; break;
              }
              timer = 500 + Math.random() * 2000;
            }
            monsterTimers.set(id, timer);
          }

          cam.update(player.position.x, player.position.y);
          efx.updateEffects(dt);

          // Occasional demo damage numbers
          if (Math.random() < 0.01) {
            const monsters = [...state.entities.values()].filter(e => e.type === 'monster');
            if (monsters.length > 0) {
              const target = monsters[Math.floor(Math.random() * monsters.length)];
              if (target) {
                const dmg = Math.floor(Math.random() * 25) + 1;
                efx.addDamageNumber(target.position.x, target.position.y - 0.5, dmg, dmg > 20);
              }
            }
          }
        },

        onRender(alpha: number) {
          const player = state.localPlayer;
          if (!player) return;

          if (cam.hasMoved) {
            rend.renderTerrain(cam, (x, y) => state.getTileAt(x, y));
            cam.clearMoved();
          }

          rend.blitBackground();

          const allEntities: RenderableEntity[] = [
            {
              id:           player.id,
              type:         'player',
              position:     player.position,
              prevPosition: player.prevPosition,
              sprite:       player.sprite,
              name:         player.name,
              health:       player.health,
              maxHealth:    player.maxHealth,
            },
            ...state.entities.values(),
          ];

          rend.renderEntities(cam, allEntities, alpha);
          rend.renderEffects(cam, efx.getActiveEffects());
          rend.renderHUD(
            player.name,
            player.health,
            player.maxHealth,
            player.level,
            player.gold,
            gameLoop.fps,
          );
        },
      });

      return gameLoop;
    },
  );

  effects.addTextEffect(0, -1.5, 'Welcome to Crik! (Offline)', '#4a7c4f');
  loop.start();
  console.log('[Offline] Demo mode running.');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('Crik - Loading...');

  const playerName = await showLoginScreen();
  console.log(`Hello, ${playerName}!`);

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  if (!canvas) throw new Error('Canvas element #game-canvas not found');

  const state = new GameState();

  // ---- Try server connection -----------------------------------------------
  const wsUrl = buildWsUrl();
  const wsClient = new WsClient();
  const adapter  = new ServerAdapter(wsClient, state);

  // Start the WebSocket handshake (does not yet send 'join')
  const connectionPromise = wsClient.connect(wsUrl);

  // Give the connection 3 seconds before surfacing the offline button
  const onlineApproved = await waitForConnectionOrOffline(3000, connectionPromise);

  if (onlineApproved) {
    // Connection is open; now negotiate with the game server
    try {
      const { playerId, worldSeed } = await adapter.connect(playerName);
      console.log(`[Online] Server assigned playerId=${playerId} worldSeed=${worldSeed}`);
      await startOnlineGame(canvas, playerName, adapter, wsClient, state);
    } catch (err) {
      console.error('[Online] Server join failed, falling back to offline mode:', err);
      wsClient.disconnect();
      state.reset();
      startOfflineGame(canvas, playerName, state);
    }
  } else {
    // User chose offline
    wsClient.disconnect();
    startOfflineGame(canvas, playerName, state);
  }
}

main().catch((err: unknown) => {
  console.error('Crik failed to start:', err);
});
