import {describe, expect, it, vi} from 'vitest';
import {computeDensity} from '../../../src/core/index.js';
import type {DensityOptions, DensityResult, WarningCode} from '../../../src/core/index.js';

/** Runs `computeDensity` and collects its warnings instead of printing them. */
function density(
  values: ArrayLike<unknown>,
  options: DensityOptions = {}
): DensityResult & {warnings: WarningCode[]} {
  const warnings: WarningCode[] = [];
  const result = computeDensity(values as ArrayLike<number>, {
    ...options,
    onWarn: (code) => warnings.push(code)
  });
  return {...result, warnings};
}

const NONE = {x: [], y: [], bandwidth: null};
const phi = (z: number) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/** The trapezoid integral of a curve. */
function integral({x, y}: DensityResult): number {
  let sum = 0;
  for (let i = 1; i < x.length; i++) {
    sum += ((y[i] + y[i - 1]) / 2) * (x[i] - x[i - 1]);
  }
  return sum;
}

describe('computeDensity', () => {
  it('matches a hand-computed estimate with a fixed bandwidth', () => {
    // Kernels of bandwidth 1 at 0 and 2: at x = 1 each adds phi(1), and the mean is phi(1).
    const result = density([0, 2], {bandwidth: 1, points: 5, domain: [-1, 3]});
    expect(result.x).toEqual([-1, 0, 1, 2, 3]);
    expect(result.y[2]).toBeCloseTo(phi(1), 15);
    expect(result.y[1]).toBeCloseTo((phi(0) + phi(2)) / 2, 15);
    expect(result.bandwidth).toBe(1);
    expect(result.warnings).toEqual([]);
  });

  it('picks the Scott and Silverman bandwidths as scipy does', () => {
    // Sample deviation of [1, 2, 3, 4] is sqrt(5/3); n = 4.
    const sd = Math.sqrt(5 / 3);
    expect(density([1, 2, 3, 4]).bandwidth).toBeCloseTo(sd * 4 ** -0.2, 14);
    expect(density([1, 2, 3, 4], {bandwidth: 'silverman'}).bandwidth).toBeCloseTo(
      sd * 3 ** -0.2,
      14
    );
  });

  it('spans 3 bandwidths past the data with 512 points by default', () => {
    const result = density([1, 2, 3, 4]);
    const h = result.bandwidth ?? NaN;
    expect(result.x).toHaveLength(512);
    expect(result.x[0]).toBe(1 - 3 * h);
    expect(result.x[511]).toBe(4 + 3 * h);
    expect(integral(result)).toBeCloseTo(1, 2);
  });

  it('draws the normal curve with the mean and the population deviation', () => {
    // [-1, 1]: mean 0, deviation 1, so the curve spans -4 to 4.
    const result = density([-1, 1], {curve: 'normal', points: 9});
    expect(result.x).toEqual([-4, -3, -2, -1, 0, 1, 2, 3, 4]);
    expect(result.y[4]).toBeCloseTo(phi(0), 15);
    expect(result.y[6]).toBeCloseTo(phi(2), 15);
    expect(result.bandwidth).toBeNull();
    // The bandwidth does not change the normal curve.
    expect(density([-1, 1], {curve: 'normal', points: 9, bandwidth: 5}).y).toEqual(result.y);
  });

  it('weights the values', () => {
    // A weight of 3 counts the kernel three times; the bandwidth is fixed.
    const weighted = density([0, 4], {weights: [3, 1], bandwidth: 1, domain: [0, 4], points: 2});
    expect(weighted.y[0]).toBeCloseTo((3 * phi(0) + phi(4)) / 4, 15);
    expect(weighted.y[1]).toBeCloseTo((3 * phi(4) + phi(0)) / 4, 15);
    // Weighted mean 1, population deviation sqrt(3).
    const normal = density([0, 4], {weights: [3, 1], curve: 'normal', points: 2});
    const sd = Math.sqrt(3);
    expect(normal.x[0]).toBeCloseTo(-3 * sd, 14);
    expect(normal.y[0]).toBeCloseTo(phi((normal.x[0] - 1) / sd) / sd, 15);
  });

  it('uses the effective sample size with weights', () => {
    // Weights [1, 1, 2]: neff = 16 / 6.
    const result = density([0, 1, 2], {weights: [1, 1, 2]});
    const mean = 5 / 4;
    const variance = (mean ** 2 + (1 - mean) ** 2 + 2 * (2 - mean) ** 2) / 4;
    const neff = 16 / 6;
    const sd = Math.sqrt(variance / (1 - 1 / neff));
    expect(result.bandwidth).toBeCloseTo(sd * neff ** -0.2, 14);
  });

  it('drops values with a weight of 0, and warns about invalid weights', () => {
    const plain = density([1, 2, 3]);
    expect(density([1, 2, 3, 100], {weights: [1, 1, 1, 0]})).toEqual(plain);
    const invalid = density([1, 2, 3, 100], {weights: [1, 1, 1, -1]});
    expect(invalid.y).toEqual(plain.y);
    expect(invalid.warnings).toEqual(['invalid-weights']);
    expect(density([1, 2, 3], {weights: 'n' as unknown as number[]}).warnings).toEqual([
      'invalid-weights'
    ]);
  });

  it('reads values as computeBins does and drops those outside the domain', () => {
    const result = density([1, '2', null, 'abc', 3, 50], {domain: [0, 10], points: 3});
    expect(result.x).toEqual([0, 5, 10]);
    expect(result.bandwidth).toBe(density([1, 2, 3]).bandwidth);
  });

  it('gives no curve for fewer than 2 distinct values', () => {
    expect(density([])).toEqual({...NONE, warnings: ['density-degenerate']});
    expect(density([5, 5, 5])).toEqual({...NONE, warnings: ['density-degenerate']});
    expect(density([5, 5, 5], {bandwidth: 1})).toEqual({...NONE, warnings: ['density-degenerate']});
    expect(density([1, 2], {weights: [0, 0]})).toEqual({...NONE, warnings: ['density-degenerate']});
    expect(density([1, 2], {domain: [3, 4]})).toEqual({...NONE, warnings: ['density-degenerate']});
  });

  it('gives no curve when the bandwidth rounds to 0', () => {
    // The deviation of 1,000 zeros and one 5e-324 underflows.
    const values = [...Array<number>(1000).fill(0), Number.MIN_VALUE];
    expect(density(values)).toEqual({...NONE, warnings: ['density-degenerate']});
    expect(density(values, {curve: 'normal'})).toEqual({...NONE, warnings: ['density-degenerate']});
  });

  it('stays finite on the widest range of doubles', () => {
    const max = Number.MAX_VALUE;
    const kde = density([-max / 2, 0, max / 2], {points: 5});
    const normal = density([-max, 0, max], {curve: 'normal', points: 5});
    for (const result of [kde, normal]) {
      expect([result.x[0], result.x[2], result.x[4]]).toEqual([-max, 0, max]);
      expect(result.x[1] / (-max / 2)).toBeCloseTo(1, 15);
      expect(result.x[3] / (max / 2)).toBeCloseTo(1, 15);
      expect(result.y.every(Number.isFinite)).toBe(true);
      expect(result.warnings).toEqual([]);
    }
  });

  it('gives no curve when the bandwidth overflows', () => {
    const max = Number.MAX_VALUE;
    expect(density([-max, max])).toEqual({...NONE, warnings: ['density-degenerate']});
    // The population deviation of the normal curve never exceeds the largest magnitude.
    expect(density([-max, max], {curve: 'normal'}).y.every(Number.isFinite)).toBe(true);
  });

  it('bins the values first above 10^7 kernel evaluations, within 0.1% of the peak', () => {
    const values = Array.from({length: 20_000}, (_, i) => Math.sin(i) * 3 + (i % 7));
    const direct = density(values, {points: 500});
    const binned = density(values, {points: 501});
    // 501 points place one more position; compare at the shared ends and the peak.
    const peak = Math.max(...direct.y);
    expect(binned.bandwidth).toBe(direct.bandwidth);
    expect(Math.abs(Math.max(...binned.y) - peak)).toBeLessThan(1e-3 * peak);
    expect(Math.abs(binned.y[0] - direct.y[0])).toBeLessThan(1e-3 * peak);
    expect(Math.abs(binned.y[500] - direct.y[499])).toBeLessThan(1e-3 * peak);
    expect(integral(binned)).toBeCloseTo(1, 2);
  });

  it('falls back to the default of every invalid option, with a warning', () => {
    const plain = density([1, 2, 3, 4]);
    const cases: [DensityOptions, WarningCode[]][] = [
      [{curve: 'line' as 'kde'}, ['invalid-option']],
      [{kernel: 'epanechnikov' as 'gaussian'}, ['invalid-option']],
      [{bandwidth: 'auto' as 'scott'}, ['invalid-option']],
      [{bandwidth: 0}, ['invalid-option']],
      [{bandwidth: Infinity}, ['invalid-option']],
      [{points: 1}, ['invalid-option']],
      [{points: NaN}, ['invalid-option']],
      [{points: '9' as unknown as number}, ['invalid-option']],
      [{domain: [0] as unknown as [number, number]}, ['invalid-option']]
    ];
    for (const [options, warnings] of cases) {
      const result = density([1, 2, 3, 4], options);
      expect(result.warnings, JSON.stringify(options)).toEqual(warnings);
      expect(result.y).toEqual(plain.y);
    }
  });

  it('rounds a fractional point count down and swaps a reversed domain', () => {
    expect(density([1, 2], {points: 3.9}).x).toHaveLength(3);
    const swapped = density([1, 2], {domain: [3, 0], points: 4});
    expect(swapped.x).toEqual([0, 1, 2, 3]);
    expect(swapped.warnings).toEqual(['domain-swapped']);
  });

  it('writes warnings to the console without onWarn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    computeDensity([1]);
    expect(warn).toHaveBeenCalledWith(
      'chartjs-chart-histogram: fewer than 2 distinct values with a positive weight: there is no density curve. (density-degenerate)'
    );
  });

  it('does not change its input', () => {
    const values = [3, 1, 2];
    const weights = [1, 2, 3];
    computeDensity(values, {weights});
    expect(values).toEqual([3, 1, 2]);
    expect(weights).toEqual([1, 2, 3]);
  });
});
