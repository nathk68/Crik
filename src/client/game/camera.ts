// Camera / viewport system
// Tracks a target position (typically the player) and converts between
// world coordinates (tile grid) and screen coordinates (pixels).

export interface ViewportBounds {
  /** Leftmost visible tile column (inclusive) */
  minCol: number;
  /** Rightmost visible tile column (inclusive) */
  maxCol: number;
  /** Topmost visible tile row (inclusive) */
  minRow: number;
  /** Bottommost visible tile row (inclusive) */
  maxRow: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export class Camera {
  /** Current camera center in world-tile coordinates (fractional for smooth movement) */
  x: number = 0;
  y: number = 0;

  /** Character cell dimensions in pixels, set by the renderer after font measurement */
  charWidth: number = 0;
  charHeight: number = 0;

  /** Canvas pixel dimensions */
  screenWidth: number = 0;
  screenHeight: number = 0;

  /** Number of visible tile columns and rows */
  viewportCols: number = 0;
  viewportRows: number = 0;

  /** True when the camera has moved enough that terrain needs a full redraw */
  hasMoved: boolean = true;

  /** Previous integer tile position -- used to detect "significant" movement */
  private prevTileX: number = -Infinity;
  private prevTileY: number = -Infinity;

  /** Smoothing factor for lerp follow (0 = no movement, 1 = instant snap) */
  private smoothing: number = 0.15;

  /**
   * Configure the camera with cell and screen dimensions.
   * Must be called whenever the font size or canvas size changes.
   */
  configure(charWidth: number, charHeight: number, screenWidth: number, screenHeight: number): void {
    this.charWidth = charWidth;
    this.charHeight = charHeight;
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.viewportCols = Math.ceil(screenWidth / charWidth) + 1;
    this.viewportRows = Math.ceil(screenHeight / charHeight) + 1;
    // Force terrain redraw on reconfigure
    this.hasMoved = true;
  }

  /**
   * Smoothly follow a target world position.
   * Call once per game tick (not per frame).
   */
  update(targetX: number, targetY: number): void {
    this.x += (targetX - this.x) * this.smoothing;
    this.y += (targetY - this.y) * this.smoothing;

    // Detect tile-level movement for terrain redraw
    const tileX = Math.floor(this.x);
    const tileY = Math.floor(this.y);
    if (tileX !== this.prevTileX || tileY !== this.prevTileY) {
      this.hasMoved = true;
      this.prevTileX = tileX;
      this.prevTileY = tileY;
    }
  }

  /**
   * Instantly snap the camera to a position (no lerp).
   */
  snapTo(worldX: number, worldY: number): void {
    this.x = worldX;
    this.y = worldY;
    this.prevTileX = Math.floor(worldX);
    this.prevTileY = Math.floor(worldY);
    this.hasMoved = true;
  }

  /**
   * Acknowledge that terrain has been redrawn.
   */
  clearMoved(): void {
    this.hasMoved = false;
  }

  /**
   * Convert a world tile position to screen pixel coordinates.
   * Returns the top-left corner of the character cell.
   */
  worldToScreen(worldX: number, worldY: number): ScreenPoint {
    const halfW = this.screenWidth / 2;
    const halfH = this.screenHeight / 2;
    return {
      x: (worldX - this.x) * this.charWidth + halfW,
      y: (worldY - this.y) * this.charHeight + halfH,
    };
  }

  /**
   * Convert screen pixel coordinates to world tile position (fractional).
   */
  screenToWorld(screenX: number, screenY: number): { x: number; y: number } {
    const halfW = this.screenWidth / 2;
    const halfH = this.screenHeight / 2;
    return {
      x: (screenX - halfW) / this.charWidth + this.x,
      y: (screenY - halfH) / this.charHeight + this.y,
    };
  }

  /**
   * Get the bounds of visible tiles (inclusive), with a small buffer for smooth scrolling.
   */
  getViewportBounds(): ViewportBounds {
    const halfCols = Math.ceil(this.viewportCols / 2);
    const halfRows = Math.ceil(this.viewportRows / 2);
    const cx = Math.floor(this.x);
    const cy = Math.floor(this.y);
    return {
      minCol: cx - halfCols,
      maxCol: cx + halfCols,
      minRow: cy - halfRows,
      maxRow: cy + halfRows,
    };
  }

  /**
   * Returns the viewport size in tile columns and rows.
   */
  getViewportSize(): { cols: number; rows: number } {
    return { cols: this.viewportCols, rows: this.viewportRows };
  }
}
