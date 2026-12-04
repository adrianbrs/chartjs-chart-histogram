import {describe, expect, it} from 'vitest';
import {ruleBinCount} from '../../../src/core/rules.js';
import {extent, moments, quantiles} from '../../../src/core/stats.js';
import type {RuleName} from '../../../src/core/types.js';

/** 0, 1, ..., n - 1: range n - 1, no ties. */
function ramp(n: number): Float64Array {
  return Float64Array.from({length: n}, (_, i) => i);
}

function count(rule: RuleName, data: Float64Array, range?: number) {
  const ext = extent(data);
  return ruleBinCount(rule, data, ext, range ?? ext.max - ext.min);
}

const SIZES = [1, 2, 3, 10, 100, 1000, 1_000_000];

describe('ruleBinCount', () => {
  describe.each(SIZES)('closed forms at n = %i', (n) => {
    const data = ramp(n);

    it('sqrt is ceil(sqrt(n))', () => {
      expect(count('sqrt', data)).toEqual({count: Math.ceil(Math.sqrt(n)), rule: 'sqrt'});
    });

    it('sturges is ceil(log2(n)) + 1', () => {
      expect(count('sturges', data)).toEqual({
        count: Math.ceil(Math.log2(n)) + 1,
        rule: 'sturges'
      });
    });

    it('rice is ceil(2 * cbrt(n))', () => {
      expect(count('rice', data)).toEqual({count: Math.ceil(2 * Math.cbrt(n)), rule: 'rice'});
    });

    it('every rule gives a finite count of at least 1', () => {
      for (const rule of ['scott', 'fd', 'doane', 'auto'] as const) {
        const result = count(rule, data);
        expect(Number.isInteger(result.count)).toBe(true);
        expect(result.count).toBeGreaterThanOrEqual(1);
      }
    });
  });

  it('sturges uses the closed form at powers of two, where numpy adds a bin', () => {
    // numpy: ceil(range / (range / (log2(4096) + 1))) can give 14; the closed form is 13.
    expect(count('sturges', ramp(4096)).count).toBe(13);
    expect(count('sturges', ramp(1024)).count).toBe(11);
  });

  it('scott uses cbrt(24 * sqrt(pi) / n) times the population standard deviation', () => {
    const data = Float64Array.from([1, 2, 3, 4, 10]);
    const sd = moments(data, 1, 10).sd;
    const width = Math.pow((24 * Math.sqrt(Math.PI)) / 5, 1 / 3) * sd;
    expect(count('scott', data)).toEqual({count: Math.ceil(9 / width), rule: 'scott'});
  });

  it('fd uses 2 * IQR / cbrt(n)', () => {
    // IQR 2 (quartiles 2 and 4); width 4 / cbrt(5) = 2.339; ceil(9 / 2.339) = 4.
    expect(count('fd', Float64Array.from([1, 2, 3, 4, 10]))).toEqual({count: 4, rule: 'fd'});
  });

  it('doane adds the skewness term to Sturges', () => {
    // Symmetric data: the term is log2(1) = 0, so 1 + log2(4) = 3.
    expect(count('doane', Float64Array.from([6, 7, 8, 9]))).toEqual({count: 3, rule: 'doane'});
    // Skewed data: more bins than the symmetric case of the same size.
    const skewed = Float64Array.from([1, 1, 1, 1, 2, 2, 3, 10]);
    const {g1} = moments(skewed, 1, 10);
    const sg1 = Math.sqrt((6 * 6) / (9 * 11));
    expect(count('doane', skewed)).toEqual({
      count: Math.ceil(1 + 3 + Math.log2(1 + Math.abs(g1) / sg1)),
      rule: 'doane'
    });
  });

  it('auto is ceil(range / min(max(fd, sqrt / 2), sturges)) over widths', () => {
    const data = Float64Array.from({length: 1000}, (_, i) => Math.sin(i) * 10 + (i % 7));
    const {min, max} = extent(data);
    const ptp = max - min;
    const [q75, q25] = quantiles(data, [0.75, 0.25]) as [number, number];
    const fd = 2 * (q75 - q25) * Math.pow(1000, -1 / 3);
    const width = Math.min(Math.max(fd, ptp / Math.sqrt(1000) / 2), ptp / (Math.log2(1000) + 1));
    expect(count('auto', data)).toEqual({count: Math.ceil(ptp / width), rule: 'auto'});
  });

  it('auto with an IQR of 0 uses min(sqrt / 2, sturges), as numpy 2.3 and later', () => {
    const data = Float64Array.from([1, 2, 3, ...Array<number>(95).fill(7), 11, 12]);
    // sqrt width 11 / 10 / 2 = 0.55; sturges width 11 / (log2(100) + 1) = 1.43.
    expect(count('auto', data)).toEqual({count: Math.ceil(11 / 0.55), rule: 'auto'});
  });

  it('width rules divide the given range, not the data range', () => {
    const data = Float64Array.from([1, 2, 3, 4, 10]);
    // fd width 2.339 over a domain of 0 to 20: ceil(20 / 2.339) = 9.
    expect(count('fd', data, 20).count).toBe(9);
    // Count rules ignore the range.
    expect(count('sqrt', data, 20).count).toBe(3);
  });

  describe('fallbacks to sturges', () => {
    it('fd with an IQR of 0', () => {
      const data = Float64Array.from([1, ...Array<number>(10).fill(5), 9]);
      expect(count('fd', data)).toEqual({count: 5, rule: 'sturges'});
    });

    it('doane with fewer than 3 values', () => {
      expect(count('doane', Float64Array.from([1, 5]))).toEqual({count: 2, rule: 'sturges'});
    });

    it('width rules on constant data inside a wider range', () => {
      const data = Float64Array.from([5, 5, 5, 5]);
      for (const rule of ['scott', 'fd', 'doane', 'auto'] as const) {
        expect(count(rule, data, 10)).toEqual({count: 3, rule: 'sturges'});
      }
    });
  });

  it('gives a huge count for an extreme outlier, which the caller caps', () => {
    const data = Float64Array.from([...Array.from({length: 99}, (_, i) => i / 10), 1e9]);
    expect(count('fd', data).count).toBeGreaterThan(1e8);
  });
});
