import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';

// The contract of the placeholder. Milestone M1 replaces these with the real cases.
// SPIKE (M0): the spike binning defaults to ceil(sqrt(n)) bins, so these ask for one.
describe('computeBins', () => {
  it('returns the documented result shape', () => {
    const result = computeBins([1, 2, 3]);

    expect(Object.keys(result).sort()).toEqual([
      'counts',
      'dropped',
      'edges',
      'rule',
      'values',
      'width'
    ]);
    expect(result.edges).toHaveLength(result.counts.length + 1);
    expect(result.values).toHaveLength(result.counts.length);
  });

  it('returns no bins for an empty array', () => {
    expect(computeBins([])).toEqual({
      edges: [],
      counts: [],
      values: [],
      width: null,
      rule: 'count',
      dropped: 0
    });
  });

  it('counts every valid value', () => {
    const result = computeBins([4, 1, 9, 1], {bins: 1});

    expect(result.edges).toEqual([1, 9]);
    expect(result.counts).toEqual([4]);
    expect(result.width).toBe(8);
    expect(result.dropped).toBe(0);
  });

  it('drops entries that are not finite numbers', () => {
    const result = computeBins([1, null, NaN, undefined, Infinity, -Infinity, 3], {bins: 1});

    expect(result.counts).toEqual([2]);
    expect(result.edges).toEqual([1, 3]);
    expect(result.dropped).toBe(5);
  });

  it('returns no bins when no entry is valid', () => {
    const result = computeBins([null, NaN, undefined]);

    expect(result.edges).toEqual([]);
    expect(result.dropped).toBe(3);
  });

  it('centers one bin of width 1 on a single value', () => {
    const result = computeBins([5]);

    expect(result.edges).toEqual([4.5, 5.5]);
    expect(result.counts).toEqual([1]);
    expect(result.width).toBe(1);
  });

  it('does not change its input', () => {
    const values = [3, null, 1];

    computeBins(values);

    expect(values).toEqual([3, null, 1]);
  });
});
