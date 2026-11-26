// Fixed-timestep game loop with variable-rate rendering.
// Game logic runs at a fixed tick rate (default 20 tps to match the server).
// Rendering runs at display refresh rate via requestAnimationFrame.
// An interpolation alpha is provided to the render callback for smooth
// entity movement between logic ticks.

export interface GameLoopCallbacks {
  /** Called at a fixed rate for game logic. dt is the fixed timestep in ms. */
  onUpdate: (dt: number) => void;
  /** Called every animation frame. alpha is [0,1) interpolation between ticks. */
  onRender: (alpha: number) => void;
}

export class GameLoop {
  private tickInterval: number; // ms per tick
  private running: boolean = false;
  private rafId: number = 0;
  private callbacks: GameLoopCallbacks;
  private accumulator: number = 0;
  private lastTime: number = 0;

  /** Performance: number of logic ticks executed last frame (useful for debugging) */
  ticksThisFrame: number = 0;
  /** Current measured FPS */
  fps: number = 0;

  private frameCount: number = 0;
  private fpsTimer: number = 0;

  /**
   * @param tickRate Game logic ticks per second (should match server tick rate)
   * @param callbacks Update and render callbacks
   */
  constructor(tickRate: number, callbacks: GameLoopCallbacks) {
    this.tickInterval = 1000 / tickRate;
    this.callbacks = callbacks;
  }

  /**
   * Begin the game loop. Idempotent -- calling start() while running is a no-op.
   */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.accumulator = 0;
    this.lastTime = performance.now();
    this.frameCount = 0;
    this.fpsTimer = 0;
    this.rafId = requestAnimationFrame(this.frame);
  }

  /**
   * Stop the game loop.
   */
  stop(): void {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }

  /**
   * Whether the loop is currently running.
   */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * Main frame callback, bound via arrow function so `this` is stable.
   */
  private frame = (now: number): void => {
    if (!this.running) return;

    const elapsed = now - this.lastTime;
    this.lastTime = now;

    // Clamp elapsed to avoid spiral of death on tab-switch or breakpoint
    const clampedElapsed = Math.min(elapsed, this.tickInterval * 10);
    this.accumulator += clampedElapsed;

    // FPS tracking
    this.frameCount++;
    this.fpsTimer += elapsed;
    if (this.fpsTimer >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.fpsTimer -= 1000;
    }

    // Run fixed-timestep updates
    this.ticksThisFrame = 0;
    while (this.accumulator >= this.tickInterval) {
      this.callbacks.onUpdate(this.tickInterval);
      this.accumulator -= this.tickInterval;
      this.ticksThisFrame++;
    }

    // Calculate interpolation alpha for smooth rendering between ticks
    const alpha = this.accumulator / this.tickInterval;
    this.callbacks.onRender(alpha);

    this.rafId = requestAnimationFrame(this.frame);
  };
}
