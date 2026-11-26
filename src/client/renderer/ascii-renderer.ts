// Dense organic ASCII rendering engine using HTML5 Canvas 2D.
//
// Two-layer architecture:
//   Background (off-screen canvas) -- static terrain tiles, redrawn only when
//     the camera moves to a new integer tile position.
//   Foreground (visible canvas)    -- entities, animated terrain (water),
//     sparkles, effects, and UI drawn every frame on top of a blit of the
//     background.
//
// Each game tile is rendered as a SUB_GRID of small characters (TILE_SUB_COLS
// wide x TILE_SUB_ROWS tall) at a small font size (FONT_SIZE px), producing a
// dense, organic ASCII art look with per-character color variation.
//
// Performance strategy:
//   - Batch fillText calls by color to minimize ctx.fillStyle changes.
//   - Cache character cell metrics; they only change on font resize.
//   - Static terrain cached on offscreen canvas; only animated tiles and
//     sparkles redraw each frame.
//   - Clip drawing to visible viewport bounds.

import type { Camera } from '@client/game/camera.js';
import type { RenderableEntity } from '@client/state/game-state.js';
import type { VisualEffect } from './effects.js';
import { TileType, TILE_RENDER } from '@shared/types/world.js';

// ---------------------------------------------------------------------------
// Sub-grid configuration
// ---------------------------------------------------------------------------

/** Characters per game tile horizontally. */
const TILE_SUB_COLS = 4;
/** Characters per game tile vertically. */
const TILE_SUB_ROWS = 3;
/** Font size in pixels for the dense terrain characters. */
const FONT_SIZE = 6;

/** Font configuration */
export interface FontConfig {
  size: number;
  family: string;
}

const DEFAULT_FONT: FontConfig = {
  size: FONT_SIZE,
  family: '"Courier New", Consolas, "Liberation Mono", monospace',
};

/** HUD font size -- larger so it stays readable. */
const HUD_FONT_SIZE = 16;

const BG_COLOR = '#0a0a0a';

// ---------------------------------------------------------------------------
// Deterministic hash functions for per-cell variation
// ---------------------------------------------------------------------------

/**
 * Fast integer hash combining two coordinates. Produces a deterministic
 * pseudo-random 32-bit integer from (x, y).
 */
function hashPos(x: number, y: number): number {
  let h = (x * 73856093) ^ (y * 19349663);
  h = ((h >> 16) ^ h) * 0x45d9f3b;
  h = ((h >> 16) ^ h) * 0x45d9f3b;
  h = (h >> 16) ^ h;
  return h >>> 0; // unsigned
}

/**
 * Returns a float in [0, 1) from a hash value.
 */
function hashFloat(h: number): number {
  return (h & 0x7fffffff) / 0x80000000;
}

/**
 * Slightly vary a hex color by a deterministic random offset in each RGB
 * channel. Amount is the max offset per channel (e.g. 15).
 */
function varyColor(baseHex: string, h: number, amount: number): string {
  const r = parseInt(baseHex.slice(1, 3), 16);
  const g = parseInt(baseHex.slice(3, 5), 16);
  const b = parseInt(baseHex.slice(5, 7), 16);

  // Three different offsets from the hash
  const dr = ((h & 0xff) / 255) * amount * 2 - amount;
  const dg = (((h >> 8) & 0xff) / 255) * amount * 2 - amount;
  const db = (((h >> 16) & 0xff) / 255) * amount * 2 - amount;

  const clamp = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
  const rr = clamp(r + dr);
  const gg = clamp(g + dg);
  const bb = clamp(b + db);

  return '#' + ((1 << 24) | (rr << 16) | (gg << 8) | bb).toString(16).slice(1);
}

// ---------------------------------------------------------------------------
// Entity ASCII art sprites
// ---------------------------------------------------------------------------

interface AsciiArtSprite {
  /** Array of rows. Each row is an array of characters (empty string = transparent). */
  rows: string[][];
  /** Width in sub-cells. */
  width: number;
  /** Height in sub-cells. */
  height: number;
}

/**
 * Parse a template string array into an AsciiArtSprite. Each string is a row.
 * Spaces are treated as transparent cells.
 */
function parseSprite(lines: string[]): AsciiArtSprite {
  const rows: string[][] = [];
  let maxW = 0;
  for (const line of lines) {
    const row: string[] = [];
    for (let i = 0; i < line.length; i++) {
      row.push(line[i] === ' ' ? '' : line[i]);
    }
    rows.push(row);
    if (row.length > maxW) maxW = row.length;
  }
  // Pad all rows to maxW
  for (const row of rows) {
    while (row.length < maxW) row.push('');
  }
  return { rows, width: maxW, height: rows.length };
}

/** Multi-character sprites for entity types. Keyed by sprite.char. */
const ENTITY_SPRITES: Record<string, AsciiArtSprite> = {
  '@': parseSprite([' O ', '/|\\', '/ \\']),         // Player
  'g': parseSprite(['/\\', '00', '\\/']),             // Goblin
  's': parseSprite([' _ ', '|#|', '|_|']),            // Skeleton
  'o': parseSprite(['___', '(o)', '~~~']),            // Slime
  'r': parseSprite(['<>', 'oo', '/\\']),              // Rat
  'w': parseSprite([' /\\', '(oo)', ' ""']),          // Wolf
  'b': parseSprite([' O ', ']|[', '/ \\']),           // Bandit
  'T': parseSprite(['\\O/', ' | ', '/ \\']),          // Troll
  'B': parseSprite([' O ', '[+]', '/ \\']),           // Blacksmith
  'M': parseSprite([' O ', '[$]', '/ \\']),           // Merchant
  'G': parseSprite([' O ', '[!]', '/ \\']),           // Guard
};

// ---------------------------------------------------------------------------
// Sparkle characters and colors
// ---------------------------------------------------------------------------

const SPARKLE_CHARS = ['*', '+', '.', '\''];
const SPARKLE_COLORS = ['#ffffff', '#ffffaa', '#ffff88', '#ddddff', '#aaffaa'];

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------

/**
 * Measures the exact pixel dimensions of a single character cell for the
 * configured monospace font.
 */
function measureCell(ctx: CanvasRenderingContext2D, font: string): { width: number; height: number } {
  ctx.font = font;
  const metrics = ctx.measureText('M');
  const width = metrics.width;
  const height = Math.ceil(
    (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) * 1.3,
  );
  return { width, height };
}

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------

export class AsciiRenderer {
  /** Visible (foreground) canvas and context. */
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;

  /** Off-screen (background / static terrain) canvas. */
  private bgCanvas!: OffscreenCanvas;
  private bgCtx!: OffscreenCanvasRenderingContext2D;

  /**
   * Tile pixel dimensions -- exposed publicly so index.ts can pass them to
   * Camera.configure(). One game tile = TILE_SUB_COLS * subCellWidth pixels
   * wide and TILE_SUB_ROWS * subCellHeight pixels tall.
   */
  charWidth: number = 0;
  charHeight: number = 0;

  /** Sub-cell dimensions in pixels (the actual character cell at FONT_SIZE). */
  private subCellWidth: number = 0;
  private subCellHeight: number = 0;

  /** Baseline offset within a sub-cell (pixels from cell top). */
  private baselineOffset: number = 0;

  /** Current small-font config (for terrain). */
  private fontConfig: FontConfig = { ...DEFAULT_FONT };
  private fontString: string = '';

  /** HUD font string (larger). */
  private hudFontString: string = '';

  /** Track whether we have been initialized. */
  private initialized: boolean = false;

  /** Animation clock (ms), updated each frame via blitBackground. */
  private animTime: number = 0;

  /** Stored references for animated overlay rendering in blitBackground. */
  private lastCamera: Camera | null = null;
  private lastGetTile: ((x: number, y: number) => TileType | null) | null = null;

  /**
   * Initialize the renderer with the visible canvas element.
   * Sets up the offscreen canvas and measures font metrics.
   */
  init(canvas: HTMLCanvasElement, fontConfig?: Partial<FontConfig>): void {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Failed to get 2d context from canvas');
    this.ctx = ctx;

    if (fontConfig) {
      if (fontConfig.size) this.fontConfig.size = fontConfig.size;
      if (fontConfig.family) this.fontConfig.family = fontConfig.family;
    }

    this.updateFontString();
    this.measureFont();

    // Create offscreen background canvas
    this.bgCanvas = new OffscreenCanvas(canvas.width, canvas.height);
    const bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
    if (!bgCtx) throw new Error('Failed to get 2d context from offscreen canvas');
    this.bgCtx = bgCtx;

    this.resize();
    this.initialized = true;
  }

  /**
   * Handle window resize. Updates both canvases to match the display.
   */
  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;

    // Size the visible canvas
    this.canvas.width = displayWidth * dpr;
    this.canvas.height = displayHeight * dpr;
    this.canvas.style.width = `${displayWidth}px`;
    this.canvas.style.height = `${displayHeight}px`;
    this.ctx.scale(dpr, dpr);

    // Size the offscreen canvas to match
    this.bgCanvas = new OffscreenCanvas(displayWidth * dpr, displayHeight * dpr);
    const bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
    if (!bgCtx) throw new Error('Failed to get 2d context from offscreen canvas on resize');
    this.bgCtx = bgCtx;
    this.bgCtx.scale(dpr, dpr);

    // Re-apply font after context reset
    this.applyFont(this.ctx);
    this.applyFont(this.bgCtx);
  }

  /**
   * Change the font size at runtime. Requires the camera to be reconfigured.
   */
  setFontSize(size: number): void {
    this.fontConfig.size = size;
    this.updateFontString();
    this.measureFont();
    if (this.initialized) {
      this.applyFont(this.ctx);
      this.applyFont(this.bgCtx);
    }
  }

  /**
   * Returns how many tile columns and rows fit on screen.
   */
  getViewportSize(): { cols: number; rows: number } {
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;
    return {
      cols: Math.ceil(displayWidth / this.charWidth) + 1,
      rows: Math.ceil(displayHeight / this.charHeight) + 1,
    };
  }

  /**
   * Render static terrain tiles to the background canvas. Animated tiles
   * (water) are drawn with a frozen frame -- the live animation overlay
   * happens in blitBackground().
   *
   * Only call when camera.hasMoved is true.
   */
  renderTerrain(camera: Camera, getTile: (x: number, y: number) => TileType | null): void {
    // Store references for animated overlay in blitBackground
    this.lastCamera = camera;
    this.lastGetTile = getTile;

    const ctx = this.bgCtx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;

    // Clear background
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, displayWidth, displayHeight);

    ctx.font = this.fontString;
    ctx.textBaseline = 'top';

    const bounds = camera.getViewportBounds();
    const scw = this.subCellWidth;
    const sch = this.subCellHeight;
    const bl = this.baselineOffset;
    const tpw = this.charWidth;  // tile pixel width
    const tph = this.charHeight; // tile pixel height

    // Batch by color to minimize fillStyle changes
    const bgBatches = new Map<string, Array<{ x: number; y: number; w: number; h: number }>>();
    const charBatches = new Map<string, Array<{ char: string; x: number; y: number }>>();

    for (let wy = bounds.minRow; wy <= bounds.maxRow; wy++) {
      for (let wx = bounds.minCol; wx <= bounds.maxCol; wx++) {
        const tile = getTile(wx, wy);
        if (tile === null) continue;

        const config = TILE_RENDER[tile];
        if (!config) continue;

        const screen = camera.worldToScreen(wx, wy);

        // Cull tiles fully outside the visible area
        if (
          screen.x + tpw < 0 ||
          screen.x > displayWidth ||
          screen.y + tph < 0 ||
          screen.y > displayHeight
        ) {
          continue;
        }

        // Draw background tint for the whole tile
        if (config.bgColor) {
          let bgBatch = bgBatches.get(config.bgColor);
          if (!bgBatch) {
            bgBatch = [];
            bgBatches.set(config.bgColor, bgBatch);
          }
          bgBatch.push({ x: screen.x, y: screen.y, w: tpw, h: tph });
        }

        // Render each sub-cell of the tile
        for (let sr = 0; sr < TILE_SUB_ROWS; sr++) {
          for (let sc = 0; sc < TILE_SUB_COLS; sc++) {
            const cellHash = hashPos(wx * TILE_SUB_COLS + sc, wy * TILE_SUB_ROWS + sr);

            // Density check: skip some cells for sparse tiles
            if (hashFloat(cellHash) > config.density) continue;

            // Pick character
            const charIdx = cellHash % config.chars.length;
            const ch = config.chars[charIdx];

            // Pick base color and vary it
            const colorIdx = (cellHash >>> 7) % config.colors.length;
            const baseColor = config.colors[colorIdx];
            const variedColor = varyColor(baseColor, cellHash >>> 3, 15);

            const px = screen.x + sc * scw;
            const py = screen.y + sr * sch;

            let batch = charBatches.get(variedColor);
            if (!batch) {
              batch = [];
              charBatches.set(variedColor, batch);
            }
            batch.push({ char: ch, x: px, y: py + bl });
          }
        }
      }
    }

    // Draw background tints
    for (const [color, rects] of bgBatches) {
      ctx.fillStyle = color;
      for (const r of rects) {
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    // Draw characters
    for (const [color, chars] of charBatches) {
      ctx.fillStyle = color;
      for (const c of chars) {
        ctx.fillText(c.char, c.x, c.y);
      }
    }
  }

  /**
   * Clear the foreground canvas.
   */
  clear(): void {
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;
    this.ctx.fillStyle = BG_COLOR;
    this.ctx.fillRect(0, 0, displayWidth, displayHeight);
  }

  /**
   * Blit the terrain background onto the foreground canvas, then render the
   * animated overlay (water animation + sparkles). Call this at the start of
   * each render frame, before drawing entities.
   */
  blitBackground(): void {
    this.animTime = performance.now();

    this.ctx.drawImage(
      this.bgCanvas,
      0, 0, this.bgCanvas.width, this.bgCanvas.height,
      0, 0, window.innerWidth, window.innerHeight,
    );

    // Render animated terrain overlay (water) and sparkles on the foreground
    if (this.lastCamera && this.lastGetTile) {
      this.renderAnimatedOverlay(this.lastCamera, this.lastGetTile);
    }
  }

  /**
   * Render entities on the foreground canvas with interpolation.
   * Entities are rendered as multi-character ASCII art sprites when available.
   */
  renderEntities(camera: Camera, entities: RenderableEntity[], alpha: number): void {
    const ctx = this.ctx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;
    const tpw = this.charWidth;
    const tph = this.charHeight;
    const scw = this.subCellWidth;
    const sch = this.subCellHeight;
    const bl = this.baselineOffset;

    ctx.font = this.fontString;
    ctx.textBaseline = 'top';

    // Batch by color
    const bgRects: Array<{ color: string; x: number; y: number; w: number; h: number }> = [];
    const charBatches = new Map<string, Array<{ char: string; x: number; y: number }>>();

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const sprite = entity.sprite;

      // Interpolate position
      const ix = entity.prevPosition.x + (entity.position.x - entity.prevPosition.x) * alpha;
      const iy = entity.prevPosition.y + (entity.position.y - entity.prevPosition.y) * alpha;

      const screen = camera.worldToScreen(ix, iy);

      // Cull off-screen (generous margin for multi-char sprites)
      if (
        screen.x + tpw * 2 < 0 ||
        screen.x - tpw > displayWidth ||
        screen.y + tph * 2 < 0 ||
        screen.y - tph > displayHeight
      ) {
        continue;
      }

      // Draw background highlight if sprite has one
      if (sprite.bgColor) {
        bgRects.push({ color: sprite.bgColor, x: screen.x, y: screen.y, w: tpw, h: tph });
      }

      // Try multi-character sprite
      const artSprite = ENTITY_SPRITES[sprite.char];
      if (artSprite) {
        // Center the sprite on the entity's tile
        const spritePixelW = artSprite.width * scw;
        const spritePixelH = artSprite.height * sch;
        const startX = screen.x + (tpw - spritePixelW) / 2;
        const startY = screen.y + (tph - spritePixelH) / 2;

        const color = sprite.color;
        let batch = charBatches.get(color);
        if (!batch) {
          batch = [];
          charBatches.set(color, batch);
        }

        for (let row = 0; row < artSprite.height; row++) {
          for (let col = 0; col < artSprite.width; col++) {
            const ch = artSprite.rows[row][col];
            if (!ch) continue; // transparent cell
            batch.push({
              char: ch,
              x: startX + col * scw,
              y: startY + row * sch + bl,
            });
          }
        }
      } else {
        // Fallback: render single character centered in tile at a larger size
        const color = sprite.color;
        let batch = charBatches.get(color);
        if (!batch) {
          batch = [];
          charBatches.set(color, batch);
        }
        // Place in center of tile
        batch.push({
          char: sprite.char,
          x: screen.x + tpw / 2 - scw / 2,
          y: screen.y + tph / 2 - sch / 2 + bl,
        });
      }
    }

    // First pass: draw background highlights
    for (const rect of bgRects) {
      ctx.fillStyle = rect.color;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }

    // Second pass: draw characters batched by color
    ctx.font = this.fontString;
    for (const [color, chars] of charBatches) {
      ctx.fillStyle = color;
      for (const c of chars) {
        ctx.fillText(c.char, c.x, c.y);
      }
    }

    // Third pass: draw entity names and health bars at readable size
    const nameFontSize = Math.max(10, HUD_FONT_SIZE - 4);
    ctx.font = `${nameFontSize}px ${this.fontConfig.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (!entity.name) continue;

      const ix = entity.prevPosition.x + (entity.position.x - entity.prevPosition.x) * alpha;
      const iy = entity.prevPosition.y + (entity.position.y - entity.prevPosition.y) * alpha;
      const screen = camera.worldToScreen(ix, iy);

      if (
        screen.x + tpw < 0 ||
        screen.x > displayWidth ||
        screen.y + tph < 0 ||
        screen.y > displayHeight
      ) {
        continue;
      }

      // Name tag
      const nameX = screen.x + tpw / 2;
      const nameY = screen.y - 2;

      // Semi-transparent background behind name
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      const nameMetrics = ctx.measureText(entity.name);
      const nameW = nameMetrics.width + 6;
      ctx.fillRect(nameX - nameW / 2, nameY - nameFontSize, nameW, nameFontSize + 2);

      ctx.fillStyle = '#ffffff';
      ctx.fillText(entity.name, nameX, nameY);

      // Health bar if present
      if (entity.health !== undefined && entity.maxHealth !== undefined && entity.maxHealth > 0) {
        const barWidth = tpw * 1.2;
        const barHeight = 3;
        const barX = nameX - barWidth / 2;
        const barY = nameY + 1;
        const healthPct = entity.health / entity.maxHealth;

        ctx.fillStyle = '#333333';
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = healthPct > 0.5 ? '#44ff44' : healthPct > 0.25 ? '#ffaa00' : '#ff4444';
        ctx.fillRect(barX, barY, barWidth * healthPct, barHeight);
      }
    }

    // Reset alignment for other drawing
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = this.fontString;
  }

  /**
   * Render visual effects (damage numbers, particles) on the foreground canvas.
   * Damage numbers and text effects are drawn at a larger font for readability.
   */
  renderEffects(camera: Camera, effects: readonly VisualEffect[]): void {
    if (effects.length === 0) return;

    const ctx = this.ctx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;

    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';

    for (let i = 0; i < effects.length; i++) {
      const effect = effects[i];
      const screen = camera.worldToScreen(effect.x, effect.y);

      // Cull off-screen
      if (
        screen.x < -50 || screen.x > displayWidth + 50 ||
        screen.y < -50 || screen.y > displayHeight + 50
      ) {
        continue;
      }

      // Fade out as effect ages
      const lifeRatio = effect.age / effect.maxAge;
      const opacity = Math.max(0, 1 - lifeRatio * lifeRatio);

      ctx.globalAlpha = opacity;
      // Render effects at a readable size (HUD scale), not the tiny terrain font
      const effectFontSize = Math.round(HUD_FONT_SIZE * effect.scale);
      ctx.font = `bold ${effectFontSize}px ${this.fontConfig.family}`;
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, screen.x, screen.y);
    }

    // Restore state
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.font = this.fontString;
  }

  /**
   * Render a simple HUD overlay (player stats) in the top-left corner.
   * Uses a larger font for readability.
   */
  renderHUD(playerName: string, health: number, maxHealth: number, level: number, gold: number, fps: number): void {
    const ctx = this.ctx;
    const padding = 10;
    const lineHeight = HUD_FONT_SIZE + 4;
    let y = padding;

    ctx.font = this.hudFontString;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    // Semi-transparent background box
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(padding - 4, padding - 4, 220, lineHeight * 5 + 12);

    // Player name
    ctx.fillStyle = '#ffffff';
    ctx.fillText(playerName, padding, y);
    y += lineHeight;

    // Health
    const healthPct = maxHealth > 0 ? health / maxHealth : 0;
    const healthColor = healthPct > 0.5 ? '#44ff44' : healthPct > 0.25 ? '#ffaa00' : '#ff4444';
    ctx.fillStyle = healthColor;
    ctx.fillText(`HP: ${health}/${maxHealth}`, padding, y);
    y += lineHeight;

    // Level
    ctx.fillStyle = '#aaaaff';
    ctx.fillText(`Level: ${level}`, padding, y);
    y += lineHeight;

    // Gold
    ctx.fillStyle = '#ffdd44';
    ctx.fillText(`Gold: ${gold}`, padding, y);
    y += lineHeight;

    // FPS
    ctx.fillStyle = '#666666';
    ctx.fillText(`FPS: ${fps}`, padding, y);
  }

  // =========================================================================
  // Private helpers
  // =========================================================================

  /**
   * Render animated tiles (water) and sparkles onto the foreground canvas.
   * Called from blitBackground() every frame.
   */
  private renderAnimatedOverlay(camera: Camera, getTile: (x: number, y: number) => TileType | null): void {
    const ctx = this.ctx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;
    const bounds = camera.getViewportBounds();
    const scw = this.subCellWidth;
    const sch = this.subCellHeight;
    const bl = this.baselineOffset;
    const tpw = this.charWidth;
    const tph = this.charHeight;
    const time = this.animTime;

    ctx.font = this.fontString;
    ctx.textBaseline = 'top';

    // Batch animated chars and sparkles by color
    const bgBatches = new Map<string, Array<{ x: number; y: number; w: number; h: number }>>();
    const charBatches = new Map<string, Array<{ char: string; x: number; y: number }>>();

    // Time-based animation offset (cycles every ~3 seconds)
    const animOffset = Math.floor(time / 300);

    for (let wy = bounds.minRow; wy <= bounds.maxRow; wy++) {
      for (let wx = bounds.minCol; wx <= bounds.maxCol; wx++) {
        const tile = getTile(wx, wy);
        if (tile === null) continue;

        const config = TILE_RENDER[tile];
        if (!config) continue;

        const screen = camera.worldToScreen(wx, wy);

        // Cull tiles outside view
        if (
          screen.x + tpw < 0 ||
          screen.x > displayWidth ||
          screen.y + tph < 0 ||
          screen.y > displayHeight
        ) {
          continue;
        }

        // Animated tiles: redraw them on foreground with time-shifted chars
        if (config.animated) {
          // Background tint
          if (config.bgColor) {
            let bgBatch = bgBatches.get(config.bgColor);
            if (!bgBatch) {
              bgBatch = [];
              bgBatches.set(config.bgColor, bgBatch);
            }
            bgBatch.push({ x: screen.x, y: screen.y, w: tpw, h: tph });
          }

          for (let sr = 0; sr < TILE_SUB_ROWS; sr++) {
            for (let sc = 0; sc < TILE_SUB_COLS; sc++) {
              const cellHash = hashPos(wx * TILE_SUB_COLS + sc, wy * TILE_SUB_ROWS + sr);

              if (hashFloat(cellHash) > config.density) continue;

              // Animate: shift character index by time
              const charIdx = (cellHash + animOffset + sr) % config.chars.length;
              const ch = config.chars[charIdx];

              const colorIdx = ((cellHash >>> 7) + animOffset) % config.colors.length;
              const baseColor = config.colors[colorIdx];
              const variedColor = varyColor(baseColor, cellHash >>> 3, 15);

              const px = screen.x + sc * scw;
              const py = screen.y + sr * sch;

              let batch = charBatches.get(variedColor);
              if (!batch) {
                batch = [];
                charBatches.set(variedColor, batch);
              }
              batch.push({ char: ch, x: px, y: py + bl });
            }
          }
        }

        // Sparkles: on any tile with sparkleChance > 0
        if (config.sparkleChance > 0) {
          for (let sr = 0; sr < TILE_SUB_ROWS; sr++) {
            for (let sc = 0; sc < TILE_SUB_COLS; sc++) {
              const cellHash = hashPos(wx * TILE_SUB_COLS + sc + 9999, wy * TILE_SUB_ROWS + sr + 7777);

              // Use a time-varying check: different cells sparkle at different times
              // Sparkle cycle: each cell has a phase, sparkles for a brief window
              const phase = (cellHash & 0xffff) / 0x10000; // 0..1
              const cycle = ((time / 2000) + phase) % 1.0;  // 0..1 cycling

              // Sparkle if cycle is in a narrow window (creates twinkling)
              if (cycle < config.sparkleChance * 30) {
                // Fade in/out within the sparkle window
                const sparkleAlpha = Math.sin(cycle / (config.sparkleChance * 30) * Math.PI);

                if (sparkleAlpha > 0.1) {
                  const sparkleChar = SPARKLE_CHARS[cellHash % SPARKLE_CHARS.length];
                  const sparkleColor = SPARKLE_COLORS[(cellHash >>> 4) % SPARKLE_COLORS.length];

                  const px = screen.x + sc * scw;
                  const py = screen.y + sr * sch;

                  // Encode alpha into color (approximate with brightened color)
                  const alphaHex = Math.round(sparkleAlpha * 255).toString(16).padStart(2, '0');
                  const sparkleKey = sparkleColor + alphaHex;

                  let batch = charBatches.get(sparkleKey);
                  if (!batch) {
                    batch = [];
                    charBatches.set(sparkleKey, batch);
                  }
                  batch.push({ char: sparkleChar, x: px, y: py + bl });
                }
              }
            }
          }
        }
      }
    }

    // Draw background tints for animated tiles
    for (const [color, rects] of bgBatches) {
      ctx.fillStyle = color;
      for (const r of rects) {
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    // Draw characters (animated tiles + sparkles)
    for (const [colorKey, chars] of charBatches) {
      // Handle sparkle colors with alpha suffix
      if (colorKey.length === 9) {
        // e.g. "#ffffffaa" -- extract alpha
        const baseColor = colorKey.slice(0, 7);
        const alpha = parseInt(colorKey.slice(7), 16) / 255;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = baseColor;
      } else {
        ctx.globalAlpha = 1;
        ctx.fillStyle = colorKey;
      }
      for (const c of chars) {
        ctx.fillText(c.char, c.x, c.y);
      }
    }

    ctx.globalAlpha = 1;
  }

  private updateFontString(): void {
    this.fontString = `${this.fontConfig.size}px ${this.fontConfig.family}`;
    this.hudFontString = `${HUD_FONT_SIZE}px ${this.fontConfig.family}`;
  }

  private measureFont(): void {
    // We need a temporary canvas context to measure if not yet initialized
    const measuringCtx = this.ctx ?? (() => {
      const tmp = document.createElement('canvas');
      return tmp.getContext('2d')!;
    })();

    const cell = measureCell(measuringCtx, this.fontString);
    this.subCellWidth = cell.width;
    this.subCellHeight = cell.height;

    // Tile pixel dimensions (what Camera sees as "char" dimensions)
    this.charWidth = TILE_SUB_COLS * cell.width;
    this.charHeight = TILE_SUB_ROWS * cell.height;

    // Calculate baseline offset within a sub-cell
    measuringCtx.font = this.fontString;
    const m = measuringCtx.measureText('M');
    this.baselineOffset = Math.round(
      (cell.height - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) / 2,
    );
  }

  private applyFont(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D): void {
    ctx.font = this.fontString;
    ctx.textBaseline = 'top';
  }
}
