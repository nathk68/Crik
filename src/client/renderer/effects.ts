// Visual effects system for damage numbers, particles, and floating text

export interface VisualEffect {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
  velocityX: number;
  velocityY: number;
  /** Font size multiplier (1.0 = normal) */
  scale: number;
}

/**
 * Manages transient visual effects like damage numbers and particle bursts.
 * Effects have a finite lifetime and are automatically cleaned up.
 */
export class EffectsManager {
  private effects: VisualEffect[] = [];

  /**
   * Add a new visual effect to the active pool.
   */
  addEffect(effect: Omit<VisualEffect, 'age'>): void {
    this.effects.push({ ...effect, age: 0 });
  }

  /**
   * Convenience: spawn a floating damage number at a world position.
   */
  addDamageNumber(worldX: number, worldY: number, amount: number, isCrit: boolean = false): void {
    this.addEffect({
      x: worldX,
      y: worldY,
      text: `-${amount}`,
      color: isCrit ? '#ff4444' : '#ff8888',
      maxAge: 1200,
      velocityX: (Math.random() - 0.5) * 0.5,
      velocityY: -1.5,
      scale: isCrit ? 1.4 : 1.0,
    });
  }

  /**
   * Convenience: spawn a heal number.
   */
  addHealNumber(worldX: number, worldY: number, amount: number): void {
    this.addEffect({
      x: worldX,
      y: worldY,
      text: `+${amount}`,
      color: '#44ff44',
      maxAge: 1000,
      velocityX: (Math.random() - 0.5) * 0.3,
      velocityY: -1.2,
      scale: 1.0,
    });
  }

  /**
   * Convenience: spawn a text notification (e.g. "Level Up!", "Miss").
   */
  addTextEffect(worldX: number, worldY: number, text: string, color: string): void {
    this.addEffect({
      x: worldX,
      y: worldY,
      text,
      color,
      maxAge: 1500,
      velocityX: 0,
      velocityY: -1.0,
      scale: 1.0,
    });
  }

  /**
   * Convenience: spawn a burst of ASCII particles at a world position.
   */
  addParticleBurst(
    worldX: number,
    worldY: number,
    char: string,
    color: string,
    count: number = 5,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 1.0 + Math.random() * 1.5;
      this.addEffect({
        x: worldX,
        y: worldY,
        text: char,
        color,
        maxAge: 600 + Math.random() * 400,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed,
        scale: 0.8,
      });
    }
  }

  /**
   * Advance all effects by deltaTime (ms). Removes expired effects.
   */
  updateEffects(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      effect.age += dt;
      if (effect.age >= effect.maxAge) {
        // Swap-remove for performance
        this.effects[i] = this.effects[this.effects.length - 1];
        this.effects.pop();
        continue;
      }
      // Move by velocity (convert from tiles/sec, dt is in ms)
      const dtSec = dt / 1000;
      effect.x += effect.velocityX * dtSec;
      effect.y += effect.velocityY * dtSec;
    }
  }

  /**
   * Returns the current list of active effects for rendering.
   */
  getActiveEffects(): readonly VisualEffect[] {
    return this.effects;
  }

  /**
   * Remove all active effects.
   */
  clear(): void {
    this.effects.length = 0;
  }
}
