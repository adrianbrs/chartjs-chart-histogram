import {describe, expect, it} from 'vitest';
import {extent, moments, quantiles} from '../../../src/core/stats.js';

const f64 = (values: number[]) => Float64Array.from(values);

describe('extent', () => {
  it('finds the smallest and largest value', () => {
    expect(extent(f64([3, -1, 7, 2]))).toEqual({min: -1, max: 7});
    expect(extent(f64([5]))).toEqual({min: 5, max: 5});
    expect(extent(f64([2, 1]))).toEqual({min: 1, max: 2});
  });

  it('handles 10 million values without overflowing the call stack', () => {
    const data = new Float64Array(10_000_000);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i * 7919) % 10_000_019;
    }
    expect(() => Math.min(...data)).toThrow(RangeError);
    const {min, max} = extent(data);
    expect(min).toBe(0);
    expect(max).toBeGreaterThan(9_999_000);
  });
});

describe('moments', () => {
  it('matches hand-computed values', () => {
    // [2, 4, 4, 4, 5, 5, 7, 9]: mean 5, population variance 4.
    const data = f64([2, 4, 4, 4, 5, 5, 7, 9]);
    const {mean, sd, g1} = moments(data, 2, 9);
    expect(mean).toBe(5);
    expect(sd).toBe(2);
    // Sum of (x - 5)^3 = -27 - 1 - 1 - 1 + 0 + 0 + 8 + 64 = 42; 42 / 8 / 2^3 = 0.65625.
    expect(g1).toBeCloseTo(0.65625, 14);
  });

  it('gives a skewness of exactly 0 for symmetric data', () => {
    expect(moments(f64([6, 7, 8, 9]), 6, 9).g1).toBe(0);
    expect(moments(f64([-3, -1, 1, 3]), -3, 3).g1).toBe(0);
  });

  it('handles n of 1 and 2, and constant data', () => {
    expect(moments(f64([4]), 4, 4)).toEqual({mean: 4, sd: 0, g1: 0});
    expect(moments(f64([1, 3]), 1, 3)).toEqual({mean: 2, sd: 1, g1: 0});
    expect(moments(f64([3, 3, 3]), 3, 3)).toEqual({mean: 3, sd: 0, g1: 0});
    expect(moments(f64([0, 0]), 0, 0)).toEqual({mean: 0, sd: 0, g1: 0});
  });

  it('does not overflow near 1e300', () => {
    const {mean, sd, g1} = moments(f64([1e300, 2e300, 3e300]), 1e300, 3e300);
    expect(mean).toBeCloseTo(2e300, -286);
    expect(sd / 1e300).toBeCloseTo(Math.sqrt(2 / 3), 12);
    expect(g1).toBeCloseTo(0, 12);
    expect(moments(f64([-1.7e308, 1.7e308]), -1.7e308, 1.7e308).sd).toBe(1.7e308);
  });

  it('sums pairwise, as numpy does, over more than 128 values', () => {
    // Values near 2^53, where a running sum drifts by several units.
    const data = new Float64Array(500);
    let total = 0n;
    for (let i = 0; i < data.length; i++) {
      data[i] = 2 ** 53 + 2 * ((i * 37) % 1000) - 1000;
      total += BigInt(data[i]);
    }
    const exact = Number(total / 500n) + Number(total % 500n) / 500;
    let running = 0;
    for (const value of data) {
      running += value;
    }
    const {mean} = moments(data, 2 ** 53 - 1000, 2 ** 53 + 998);
    // One unit in the last place near 2^53 is 2 (1 just below it).
    expect(Math.abs(mean - exact)).toBeLessThanOrEqual(2);
    expect(Math.abs(running / 500 - exact)).toBeGreaterThan(Math.abs(mean - exact));
  });
});

describe('quantiles', () => {
  it('interpolates linearly at (n - 1) * q, as numpy does', () => {
    // numpy.percentile([1, 2, 3, 4, 10], [75, 25]) is [4, 2].
    expect(quantiles(f64([1, 2, 3, 4, 10]), [0.75, 0.25])).toEqual([4, 2]);
    // Even n: positions 2.25 and 0.75 of [1, 2, 3, 4].
    expect(quantiles(f64([4, 1, 3, 2]), [0.75, 0.25])).toEqual([3.25, 1.75]);
  });

  it('handles tiny n and the ends', () => {
    expect(quantiles(f64([7]), [0.25, 0.5, 1])).toEqual([7, 7, 7]);
    expect(quantiles(f64([1, 3]), [0, 0.25, 0.5, 1])).toEqual([1, 1.5, 2, 3]);
  });

  it('uses the second form of the interpolation from t = 0.5', () => {
    // numpy: b - (b - a) * (1 - t) when t >= 0.5.
    expect(quantiles(f64([0, 0.1]), [0.7])).toEqual([0.1 - 0.1 * (1 - 0.7)]);
    expect(quantiles(f64([0, 0.1]), [0.3])).toEqual([0 + 0.1 * 0.3]);
  });

  it('agrees with a full sort on large unsorted data', () => {
    const data = new Float64Array(5001);
    for (let i = 0; i < data.length; i++) {
      data[i] = ((i * 7919) % 5003) - 2500.5;
    }
    const sorted = [...data].sort((a, b) => a - b);
    const at = (q: number) => {
      const position = (sorted.length - 1) * q;
      const below = Math.floor(position);
      const t = position - below;
      const a = sorted[below];
      const b = sorted[below + 1];
      return t >= 0.5 ? b - (b - a) * (1 - t) : a + (b - a) * t;
    };
    expect(quantiles(data, [0.75, 0.25, 0.1, 0.9])).toEqual([at(0.75), at(0.25), at(0.1), at(0.9)]);
  });

  it('handles many repeated values', () => {
    const data = f64([...Array<number>(700).fill(7), 1, 2, 3, ...Array<number>(700).fill(9)]);
    expect(quantiles(data, [0.25, 0.75])).toEqual([7, 9]);
  });

  it('does not reorder its input', () => {
    const data = f64([5, 1, 4, 2, 3]);
    quantiles(data, [0.5]);
    expect([...data]).toEqual([5, 1, 4, 2, 3]);
  });
});
