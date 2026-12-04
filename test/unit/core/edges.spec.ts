import {describe, expect, it} from 'vitest';
import {
  belowPrecision,
  explicitEdges,
  precisionLimit,
  ulp,
  uniformEdges,
  widthEdges
} from '../../../src/core/edges.js';
import {expectEdges} from '../helpers.js';

function increasing(edges: readonly number[]): boolean {
  return edges.every((edge, i) => i === 0 || edge > edges[i - 1]);
}

describe('ulp', () => {
  it('is the gap to the next double', () => {
    expect(ulp(1)).toBe(Number.EPSILON);
    expect(ulp(1.5)).toBe(Number.EPSILON);
    expect(ulp(2 ** 53)).toBe(2);
    expect(ulp(0)).toBe(Number.MIN_VALUE);
    expect(ulp(Number.MIN_VALUE)).toBe(Number.MIN_VALUE);
  });

  it('is right just below a power of two, where Math.log2 rounds up', () => {
    expect(Math.log2(Number.MAX_VALUE)).toBe(1024);
    expect(ulp(Number.MAX_VALUE)).toBe(2 ** 971);
    expect(ulp(1.7976931348623151e308)).toBe(2 ** 971);
    expect(ulp(2 - Number.EPSILON)).toBe(Number.EPSILON);
  });
});

describe('uniformEdges', () => {
  it('keeps the first and last edge exact', () => {
    const edges = uniformEdges(39, 60, 5);
    expect(edges).toEqual([39, 43.2, 47.4, 51.6, 55.8, 60]);
  });

  it('computes each edge by multiplication and removes representation noise', () => {
    // A running sum gives 0.30000000000000004 at the third edge.
    expect(uniformEdges(0, 1, 10)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
    expect(uniformEdges(0, 0.07, 7)).toEqual([0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07]);
    expect(uniformEdges(-1, 1, 10)[5]).toBe(0);
  });

  it('keeps a non-terminating step as computed', () => {
    // Rounding 20 + 1/7 to 14 digits would move it by about 40 units in the last place.
    const edges = uniformEdges(20, 21, 7);
    expect(edges[1]).toBe(20 + 1 / 7);
    expect(uniformEdges(0, 1, 3)).toEqual([0, 1 / 3, 2 / 3, 1]);
  });

  it('keeps an edge that lies exactly on a value', () => {
    // log2(10) is the middle edge of [0, log2(100)]; rounding would move it past the value.
    const edges = uniformEdges(0, Math.log2(100), 10);
    expect(edges[5]).toBeLessThanOrEqual(Math.log2(10));
  });

  it('rounds at widths 0.1, 0.07, 1e-9 and 1e9', () => {
    expectEdges(uniformEdges(0, 0.5, 5), [0, 0.1, 0.2, 0.3, 0.4, 0.5]);
    expect(uniformEdges(0, 0.21, 3)).toEqual([0, 0.07, 0.14, 0.21]);
    expect(uniformEdges(1, 1 + 3e-9, 3)).toEqual([1, 1.000000001, 1.000000002, 1.000000003]);
    expect(uniformEdges(0, 3e9, 3)).toEqual([0, 1e9, 2e9, 3e9]);
  });

  it('skips rounding at magnitudes of 1e13 and above', () => {
    expect(uniformEdges(0, 3e15, 3)).toEqual([0, 1e15, 2e15, 3e15]);
  });

  it('skips rounding when the step is under 100 rounding units', () => {
    const edges = uniformEdges(1, 1 + 4e-13, 4);
    expect(increasing(edges)).toBe(true);
    expect(edges[1]).toBe(1 + 1e-13);
  });

  it('keeps tiny ranges increasing', () => {
    const edges = uniformEdges(1 - 1e-12, 1 + 1e-12, 20);
    expect(edges).toHaveLength(21);
    expect(increasing(edges)).toBe(true);
  });

  it('works near 1e300 and across a span that overflows', () => {
    const big = uniformEdges(1e300, 2e300, 4);
    expect(big[0]).toBe(1e300);
    expect(big[4]).toBe(2e300);
    expect(increasing(big)).toBe(true);
    const wide = uniformEdges(-1.5e308, 1.5e308, 10);
    expect(wide.every(Number.isFinite)).toBe(true);
    expect(increasing(wide)).toBe(true);
    expect(wide[0]).toBe(-1.5e308);
    expect(wide[10]).toBe(1.5e308);
  });

  it('gives one bin from lo to hi', () => {
    expect(uniformEdges(-1.4, 5.6, 1)).toEqual([-1.4, 5.6]);
  });
});

describe('widthEdges', () => {
  it('ends one full bin beyond the maximum', () => {
    expect(widthEdges(6, 9, 1, 1000)).toEqual({
      edges: [6, 7, 8, 9, 10],
      count: 4,
      precision: false
    });
  });

  it('counts a quotient a few units below a whole number as that number', () => {
    // 0.3 / 0.1 is 2.9999999999999996.
    expect(widthEdges(0, 0.3, 0.1, 1000).edges).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    // 0.07 / 0.01 is 7.000000000000001.
    expect(widthEdges(0, 0.07, 0.01, 1000).count).toBe(8);
  });

  it('gives one bin when the width exceeds the range', () => {
    expect(widthEdges(2, 4.4, 20, 1000).edges).toEqual([2, 22]);
  });

  it('starts at an anchor below the data', () => {
    expect(widthEdges(0, 9.5, 5, 1000).edges).toEqual([0, 5, 10]);
  });

  it('returns only the count above maxBins', () => {
    expect(widthEdges(0, 9, 0.001, 1000)).toEqual({edges: null, count: 9001, precision: false});
  });

  it('refuses a width below the floating-point resolution', () => {
    expect(widthEdges(2 ** 53, 2 ** 53 + 100, 1, 1000)).toEqual({
      edges: null,
      count: 101,
      precision: true
    });
  });

  it('refuses a last edge that overflows', () => {
    expect(widthEdges(1.7e308, 1.79e308, 1e307, 1000).precision).toBe(true);
  });
});

describe('explicitEdges', () => {
  it('returns a sorted copy and leaves the input alone', () => {
    const input = [5, 0, 2, 1, 3, 4];
    const result = explicitEdges(input);
    expect(result).toEqual({edges: [0, 1, 2, 3, 4, 5], duplicates: false});
    expect(input).toEqual([5, 0, 2, 1, 3, 4]);
    expect(result?.edges).not.toBe(input);
  });

  it('drops duplicates and says so', () => {
    expect(explicitEdges([5, 0, 2, 2, 1, 3, 4])).toEqual({
      edges: [0, 1, 2, 3, 4, 5],
      duplicates: true
    });
    expect(explicitEdges([-0, 0, 1])).toEqual({edges: [0, 1], duplicates: true});
  });

  it('refuses invalid entries and fewer than two distinct edges', () => {
    expect(explicitEdges([0, NaN, 1])).toBeNull();
    expect(explicitEdges([0, Infinity])).toBeNull();
    expect(explicitEdges([0, '1'])).toBeNull();
    expect(explicitEdges([0, null])).toBeNull();
    expect(explicitEdges([1])).toBeNull();
    expect(explicitEdges([2, 2])).toBeNull();
    expect(explicitEdges([])).toBeNull();
  });
});

describe('precision limits', () => {
  it('allows steps of at least 4 units in the last place', () => {
    expect(belowPrecision(8, 2 ** 53)).toBe(false);
    expect(belowPrecision(7, 2 ** 53)).toBe(true);
    expect(belowPrecision(1e-12, 1)).toBe(false);
  });

  it('gives the largest count whose step is large enough, and at least 1', () => {
    expect(precisionLimit(2 ** 53, 2 ** 53 + 96)).toBe(12);
    expect(precisionLimit(1, 1 + Number.EPSILON)).toBe(1);
    expect(precisionLimit(0, 1)).toBeGreaterThan(1e15);
  });
});
