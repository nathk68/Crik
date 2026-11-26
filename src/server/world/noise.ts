/**
 * Noise generation utilities for procedural world generation.
 *
 * Uses simplex-noise v4 (createNoise2D) seeded via the alea PRNG so that
 * every noise sample is fully deterministic from the world seed.
 */

import { createNoise2D } from 'simplex-noise';
import Alea from 'alea';

/** A seeded 2-D noise function that returns values in [-1, 1]. */
export type Noise2DFn = (x: number, y: number) => number;

/**
 * Create a seeded simplex noise function.
 *
 * @param seed - Any string or number. Same seed always produces the same noise.
 * @returns A `Noise2DFn` backed by an Alea PRNG seeded with `seed`.
 */
export function createSeededNoise(seed: number | string): Noise2DFn {
  const prng = Alea(String(seed));
  return createNoise2D(prng);
}

/**
 * Sample multi-octave (fractal) noise at a given world coordinate.
 *
 * Each successive octave doubles the frequency (lacunarity) and halves the
 * amplitude (persistence), layering fine detail on top of broad shapes.
 * The result is normalised so the theoretical maximum amplitude maps to [-1, 1].
 *
 * @param noiseFn    - Base noise function produced by `createSeededNoise`.
 * @param x          - World X coordinate.
 * @param y          - World Y coordinate.
 * @param octaves    - Number of octave layers (2–8 is typical).
 * @param persistence - Amplitude multiplier per octave (0–1; 0.5 is classic).
 * @param lacunarity  - Frequency multiplier per octave (>1; 2.0 is classic).
 * @returns Value in the range [-1, 1].
 */
export function octaveNoise(
  noiseFn: Noise2DFn,
  x: number,
  y: number,
  octaves: number,
  persistence: number,
  lacunarity: number,
): number {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxAmplitude = 0; // For normalisation

  for (let o = 0; o < octaves; o++) {
    value += noiseFn(x * frequency, y * frequency) * amplitude;
    maxAmplitude += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  // Normalise to [-1, 1]
  return value / maxAmplitude;
}
