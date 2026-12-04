import fc from 'fast-check';
import {describe, expect, it} from 'vitest';
import {computeDensity} from '../../../src/core/index.js';
import type {DensityOptions, DensityResult} from '../../../src/core/index.js';
import {values} from './arbitraries.js';

function run(input: readonly unknown[], opts: DensityOptions = {}): DensityResult {
  return computeDensity(input as number[], {...opts, onWarn: () => undefined});
}

/**
 * Ordinary samples: at least two distinct values of moderate magnitude. Subnormal values
 * are read as 0: two of them alone give a bandwidth too small for a curve.
 */
const sample = fc
  .array(
    fc.oneof(
      fc.double({min: -1e3, max: 1e3, noNaN: true}).map((v) => (Math.abs(v) < 1e-200 ? 0 : v)),
      fc.integer({min: -20, max: 20}),
      fc.integer({min: -50, max: 50}).map((k) => k / 10)
    ),
    {minLength: 2, maxLength: 200}
  )
  .filter((list) => new Set(list).size >= 2);

const curve = fc.constantFrom<DensityOptions['curve']>('kde', 'normal');
const bandwidth = fc.constantFrom<DensityOptions['bandwidth']>('scott', 'silverman');

/** The trapezoid integral of a curve. */
function integral({x, y}: DensityResult): number {
  let sum = 0;
  for (let i = 1; i < x.length; i++) {
    sum += ((y[i] + y[i - 1]) / 2) * (x[i] - x[i - 1]);
  }
  return sum;
}

describe('properties of computeDensity', () => {
  it('returns a curve of finite, non-negative densities at increasing positions, or none', () => {
    fc.assert(
      fc.property(values, curve, fc.integer({min: 2, max: 300}), (input, c, points) => {
        const result = run(input, {curve: c, points});
        if (result.x.length === 0) {
          expect(result).toEqual({x: [], y: [], bandwidth: null});
          return;
        }
        expect(result.x).toHaveLength(points);
        expect(result.y).toHaveLength(points);
        for (let i = 0; i < points; i++) {
          expect(Number.isFinite(result.x[i])).toBe(true);
          expect(Number.isFinite(result.y[i]) && result.y[i] >= 0).toBe(true);
          if (i > 0) {
            expect(result.x[i]).toBeGreaterThanOrEqual(result.x[i - 1]);
          }
        }
        if (c === 'kde') {
          expect(result.bandwidth).toBeGreaterThan(0);
        } else {
          expect(result.bandwidth).toBeNull();
        }
      })
    );
  });

  it('integrates to 1 over its default range', () => {
    fc.assert(
      fc.property(sample, curve, bandwidth, (input, c, b) => {
        // Kernels lose at most 0.14% of their mass past 3 bandwidths; the trapezoid rule
        // on 512 points adds little more.
        expect(Math.abs(integral(run(input, {curve: c, bandwidth: b})) - 1)).toBeLessThan(5e-3);
      })
    );
  });

  it('scales with the data: a power of two times the values', () => {
    fc.assert(
      fc.property(sample, curve, fc.constantFrom(0.25, 0.5, 2, 1024), (input, c, k) => {
        const base = run(input, {curve: c, points: 64});
        const scaled = run(
          input.map((value) => value * k),
          {curve: c, points: 64}
        );
        expect(scaled.x).toEqual(base.x.map((value) => value * k));
        scaled.y.forEach((value, i) => {
          expect(value).toBeCloseTo(base.y[i] / k, 12);
        });
        if (base.bandwidth !== null) {
          expect(scaled.bandwidth).toBe(base.bandwidth * k);
        }
      })
    );
  });

  it('is symmetric: negated values give the mirrored curve', () => {
    fc.assert(
      fc.property(sample, curve, (input, c) => {
        const base = run(input, {curve: c, points: 33});
        const mirrored = run(
          input.map((value) => -value),
          {curve: c, points: 33}
        );
        const peak = Math.max(...base.y);
        mirrored.y.forEach((value, i) => {
          expect(Math.abs(value - base.y[32 - i])).toBeLessThanOrEqual(1e-9 * peak);
        });
      })
    );
  });

  it('weights of 1, or all scaled by a power of two, change nothing', () => {
    fc.assert(
      fc.property(sample, curve, fc.constantFrom(1, 0.5, 4), (input, c, k) => {
        const base = run(input, {curve: c, points: 32});
        expect(run(input, {curve: c, points: 32, weights: input.map(() => k)})).toEqual(base);
      })
    );
  });

  it('is the same curve, up to rounding, whatever the order of the values', () => {
    fc.assert(
      fc.property(sample, curve, (input, c) => {
        const base = run(input, {curve: c, points: 32});
        const reversed = run([...input].reverse(), {curve: c, points: 32});
        const peak = Math.max(...base.y);
        reversed.y.forEach((value, i) => {
          expect(Math.abs(value - base.y[i])).toBeLessThanOrEqual(1e-9 * peak);
        });
      })
    );
  });
});
