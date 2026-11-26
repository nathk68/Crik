// Core ASCII rendering engine using HTML5 Canvas 2D.
//
// Two-layer architecture:
//   Background (off-screen canvas) -- terrain tiles, redrawn only when the
//     camera moves to a new integer tile position.
//   Foreground (visible canvas)    -- entities, effects, and UI drawn every
//     frame on top of a blit of the background.
//
// Performance strategy:
//   - Batch fillText calls by color to minimize ctx.fillStyle changes.
//   - Cache character cell metrics; they only change on font resize.
//   - Clip drawing to visible viewport bounds.

import type { Camera } from '@client/game/camera.js';
import type { RenderableEntity } from '@client/state/game-state.js';
import type { VisualEffect } from './effects.js';
import { TileType, TILE_ASCII } from '@shared/types/world.js';

/** Font configuration */
export interface FontConfig {
  size: number;
  family: string;
}

const DEFAULT_FONT: FontConfig = {
  size: 16,
  family: '"Courier New", Consolas, "Liberation Mono", monospace',
};

const BG_COLOR = '#0a0a0a';

/**
 * Measures and caches the exact pixel dimensions of a single character cell
 * for the configured monospace font.
 */
function measureCell(ctx: CanvasRenderingContext2D, font: string): { width: number; height: number } {
  ctx.font = font;
  // Use a wide sample to get a stable average, though monospace should be uniform
  const metrics = ctx.measureText('M');
  const width = metrics.width;
  // actualBoundingBoxAscent + actualBoundingBoxDescent gives tight height.
  // We add a small line-spacing factor for readability.
  const height = Math.ceil(
    (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent) * 1.3,
  );
  return { width, height };
}

export class AsciiRenderer {
  /** Visible (foreground) canvas and context */
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;

  /** Off-screen (background / terrain) canvas */
  private bgCanvas!: OffscreenCanvas;
  private bgCtx!: OffscreenCanvasRenderingContext2D;

  /** Cell dimensions in pixels */
  charWidth: number = 0;
  charHeight: number = 0;

  /** Baseline offset within a cell (pixels from cell top) */
  private baselineOffset: number = 0;

  /** Current font config */
  private fontConfig: FontConfig = { ...DEFAULT_FONT };
  private fontString: string = '';

  /** Track whether we have been initialized */
  private initialized: boolean = false;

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

    // Create offscreen background canvas (sized to match visible canvas)
    this.bgCanvas = new OffscreenCanvas(canvas.width, canvas.height);
    const bgCtx = this.bgCanvas.getContext('2d', { alpha: false });
    if (!bgCtx) throw new Error('Failed to get 2d context from offscreen canvas');
    this.bgCtx = bgCtx;

    this.resize();
    this.initialized = true;
  }

  /**
   * Handle window resize. Updates both canvases to match the display.
   * Should be called from a resize event handler.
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
   * Render terrain tiles to the background canvas.
   * Only call when camera.hasMoved is true.
   *
   * @param camera  Current camera state
   * @param getTile Function that returns the tile type at a world position, or null if unknown
   */
  renderTerrain(camera: Camera, getTile: (x: number, y: number) => TileType | null): void {
    const ctx = this.bgCtx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;

    // Clear background
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, displayWidth, displayHeight);

    ctx.font = this.fontString;
    ctx.textBaseline = 'top';

    const bounds = camera.getViewportBounds();

    // Batch tiles by color to minimize fillStyle changes
    const batches = new Map<string, Array<{ char: string; sx: number; sy: number }>>();

    for (let wy = bounds.minRow; wy <= bounds.maxRow; wy++) {
      for (let wx = bounds.minCol; wx <= bounds.maxCol; wx++) {
        const tile = getTile(wx, wy);
        if (tile === null) continue;

        const appearance = TILE_ASCII[tile];
        if (!appearance) continue;

        const screen = camera.worldToScreen(wx, wy);

        // Cull tiles fully outside the visible area
        if (
          screen.x + this.charWidth < 0 ||
          screen.x > displayWidth ||
          screen.y + this.charHeight < 0 ||
          screen.y > displayHeight
        ) {
          continue;
        }

        let batch = batches.get(appearance.color);
        if (!batch) {
          batch = [];
          batches.set(appearance.color, batch);
        }
        batch.push({ char: appearance.char, sx: screen.x, sy: screen.y + this.baselineOffset });
      }
    }

    // Draw batches
    for (const [color, chars] of batches) {
      ctx.fillStyle = color;
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        ctx.fillText(c.char, c.sx, c.sy);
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
   * Blit the terrain background onto the foreground canvas.
   * Call this at the start of each render frame, before drawing entities.
   */
  blitBackground(): void {
    this.ctx.drawImage(
      this.bgCanvas,
      0, 0, this.bgCanvas.width, this.bgCanvas.height,
      0, 0, window.innerWidth, window.innerHeight,
    );
  }

  /**
   * Render entities on the foreground canvas with interpolation.
   *
   * @param camera   Current camera
   * @param entities Array of entities to render
   * @param alpha    Interpolation factor [0, 1) between ticks
   */
  renderEntities(camera: Camera, entities: RenderableEntity[], alpha: number): void {
    const ctx = this.ctx;
    const displayWidth = window.innerWidth;
    const displayHeight = window.innerHeight;

    ctx.font = this.fontString;
    ctx.textBaseline = 'top';

    // Batch by color
    const batches = new Map<string, Array<{ char: string; sx: number; sy: number; bgColor?: string; bgX: number; bgY: number }>>();

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      const sprite = entity.sprite;

      // Interpolate position
      const ix = entity.prevPosition.x + (entity.position.x - entity.prevPosition.x) * alpha;
      const iy = entity.prevPosition.y + (entity.position.y - entity.prevPosition.y) * alpha;

      const screen = camera.worldToScreen(ix, iy);

      // Cull off-screen
      if (
        screen.x + this.charWidth < 0 ||
        screen.x > displayWidth ||
        screen.y + this.charHeight < 0 ||
        screen.y > displayHeight
      ) {
        continue;
      }

      let batch = batches.get(sprite.color);
      if (!batch) {
        batch = [];
        batches.set(sprite.color, batch);
      }
      batch.push({
        char: sprite.char,
        sx: screen.x,
        sy: screen.y + this.baselineOffset,
        bgColor: sprite.bgColor,
        bgX: screen.x,
        bgY: screen.y,
      });
    }

    // First pass: draw background highlights
    for (const [, chars] of batches) {
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        if (c.bgColor) {
          ctx.fillStyle = c.bgColor;
          ctx.fillRect(c.bgX, c.bgY, this.charWidth, this.charHeight);
        }
      }
    }

    // Second pass: draw characters batched by color
    for (const [color, chars] of batches) {
      ctx.fillStyle = color;
      for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        ctx.fillText(c.char, c.sx, c.sy);
      }
    }

    // Third pass: draw entity names above them
    ctx.font = `${Math.max(10, this.fontConfig.size - 4)}px ${this.fontConfig.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';

    for (let i = 0; i < entities.length; i++) {
      const entity = entities[i];
      if (!entity.name) continue;

      const ix = entity.prevPosition.x + (entity.position.x - entity.prevPosition.x) * alpha;
      const iy = entity.prevPosition.y + (entity.position.y - entity.prevPosition.y) * alpha;
      const screen = camera.worldToScreen(ix, iy);

      if (
        screen.x + this.charWidth < 0 ||
        screen.x > displayWidth ||
        screen.y + this.charHeight < 0 ||
        screen.y > displayHeight
      ) {
        continue;
      }

      // Name tag
      const nameX = screen.x + this.charWidth / 2;
      const nameY = screen.y - 2;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(entity.name, nameX, nameY);

      // Health bar if present
      if (entity.health !== undefined && entity.maxHealth !== undefined && entity.maxHealth > 0) {
        const barWidth = this.charWidth * 2;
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
      const opacity = Math.max(0, 1 - lifeRatio * lifeRatio); // Ease-out fade

      ctx.globalAlpha = opacity;
      ctx.font = `${Math.round(this.fontConfig.size * effect.scale)}px ${this.fontConfig.family}`;
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, screen.x, screen.y + this.baselineOffset);
    }

    // Restore state
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.font = this.fontString;
  }

  /**
   * Render a simple HUD overlay (player stats) in the top-left corner.
   */
  renderHUD(playerName: string, health: number, maxHealth: number, level: number, gold: number, fps: number): void {
    const ctx = this.ctx;
    const padding = 10;
    const lineHeight = this.fontConfig.size + 4;
    let y = padding;

    ctx.font = `${this.fontConfig.size}px ${this.fontConfig.family}`;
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

  // -- Private helpers --

  private updateFontString(): void {
    this.fontString = `${this.fontConfig.size}px ${this.fontConfig.family}`;
  }

  private measureFont(): void {
    // We need a temporary canvas context to measure if not yet initialized
    const measuringCtx = this.ctx ?? (() => {
      const tmp = document.createElement('canvas');
      return tmp.getContext('2d')!;
    })();

    const cell = measureCell(measuringCtx, this.fontString);
    this.charWidth = cell.width;
    this.charHeight = cell.height;

    // Calculate baseline offset: distance from cell top to text baseline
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
