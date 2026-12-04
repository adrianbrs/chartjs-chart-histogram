import {describe, expect, it} from 'vitest';
import {applyStat} from '../../../src/core/stat.js';

const equal = [0, 1, 2, 3];
const unequal = [0, 1, 3, 7];
const counts = [2, 1, 1];

describe('applyStat', () => {
  it('count', () => {
    expect(applyStat(counts, equal, 'count', false)).toEqual([2, 1, 1]);
  });

  it('relative and percent', () => {
    expect(applyStat(counts, equal, 'relative', false)).toEqual([0.5, 0.25, 0.25]);
    expect(applyStat(counts, equal, 'percent', false)).toEqual([50, 25, 25]);
  });

  it('density divides by each bin’s own width', () => {
    expect(applyStat(counts, equal, 'density', false)).toEqual([0.5, 0.25, 0.25]);
    expect(applyStat(counts, unequal, 'density', false)).toEqual([0.5, 0.125, 0.0625]);
    // The area is 1.
    const density = applyStat(counts, unequal, 'density', false);
    expect(density.reduce((area, d, i) => area + d * (unequal[i + 1] - unequal[i]), 0)).toBe(1);
  });

  it('density of a bin wider than the largest double stays above 0 (fast-check)', () => {
    const edges = [-1e300, 1.797693124862316e308];
    expect(edges[1] - edges[0]).toBe(Infinity);
    const [density] = applyStat([2], edges, 'density', false);
    expect(density).toBeGreaterThan(0);
    // The area, computed on halves, is 1.
    expect(density * (edges[1] / 2 - edges[0] / 2) * 2).toBeCloseTo(1, 9);
  });

  it.each([
    ['count', [2, 3, 4], [4, 2, 1]],
    ['relative', [0.5, 0.75, 1], [1, 0.5, 0.25]],
    ['percent', [50, 75, 100], [100, 50, 25]],
    ['density', [0.5, 0.75, 1], [1, 0.5, 0.25]]
  ] as const)('cumulative %s, forward and reverse', (stat, forward, reverse) => {
    expect(applyStat(counts, unequal, stat, 'forward')).toEqual(forward);
    expect(applyStat(counts, unequal, stat, 'reverse')).toEqual(reverse);
  });

  it('ends a cumulative share at exactly 1 and 100', () => {
    const thirds = [1, 1, 1];
    expect(applyStat(thirds, equal, 'relative', 'forward').at(-1)).toBe(1);
    expect(applyStat(thirds, equal, 'percent', 'forward').at(-1)).toBe(100);
    expect(applyStat(thirds, equal, 'percent', 'reverse')[0]).toBe(100);
    // Empty bins after the last value keep the end value.
    expect(applyStat([1, 2, 0, 0], [0, 1, 2, 3, 4], 'relative', 'forward')).toEqual([
      1 / 3,
      1,
      1,
      1
    ]);
  });

  it('gives all zeros when every count is 0', () => {
    for (const stat of ['count', 'relative', 'percent', 'density'] as const) {
      for (const cumulative of [false, 'forward', 'reverse'] as const) {
        expect(applyStat([0, 0], [0, 1, 2], stat, cumulative)).toEqual([0, 0]);
      }
    }
  });
});
