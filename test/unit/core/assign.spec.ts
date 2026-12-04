import {describe, expect, it} from 'vitest';
import {assignSearch, assignUniform} from '../../../src/core/assign.js';

const f64 = (values: number[]) => Float64Array.from(values);

describe.each([
  ['assignUniform', assignUniform],
  ['assignSearch', assignSearch]
])('%s', (_, assign) => {
  const edges = [0, 1, 2, 3];

  it('closed left: a value on an interior edge starts the next bin', () => {
    expect(assign(f64([0, 1, 2, 3]), edges, 'left')).toEqual([1, 1, 2]);
  });

  it('closed right: a value on an interior edge ends its bin', () => {
    expect(assign(f64([0, 1, 2, 3]), edges, 'right')).toEqual([2, 1, 1]);
  });

  it('includes the outer edges on both sides', () => {
    expect(assign(f64([0, 3]), edges, 'left')).toEqual([1, 0, 1]);
    expect(assign(f64([0, 3]), edges, 'right')).toEqual([1, 0, 1]);
  });

  it('skips values outside the edges', () => {
    expect(assign(f64([-1, 0.5, 4]), edges, 'left')).toEqual([1, 0, 0]);
    expect(assign(f64([-1, 0.5, 4]), edges, 'right')).toEqual([1, 0, 0]);
  });

  it('puts values reached through float arithmetic in the bin of the stored edge', () => {
    const tenths = [0, 0.1, 0.2, 0.3, 0.4];
    // 0.1 + 0.2 is 0.30000000000000004: just above the edge 0.3.
    expect(assign(f64([0.1 + 0.2]), tenths, 'left')).toEqual([0, 0, 0, 1]);
    expect(assign(f64([0.1 + 0.2]), tenths, 'right')).toEqual([0, 0, 0, 1]);
    // 0.3 * 3 is 0.8999999999999999: below the edge 0.9 (d3 295).
    const domain = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
    expect(assign(f64([0.3 * 3]), domain, 'left')[8]).toBe(1);
  });

  it('handles a single bin', () => {
    expect(assign(f64([-1.4, 2, 5.6]), [-1.4, 5.6], 'left')).toEqual([3]);
    expect(assign(f64([-1.4, 2, 5.6]), [-1.4, 5.6], 'right')).toEqual([3]);
  });
});

describe('assignUniform', () => {
  it('corrects an index that the division puts one bin off', () => {
    // (1.9999999999999998 + 10) / 20 * 10 is exactly 6: the value belongs to bin 5 [0, 2).
    const edges = [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10];
    expect(assignUniform(f64([1.9999999999999998]), edges, 'left')[5]).toBe(1);
    expect(assignUniform(f64([1.9999999999999998]), edges, 'right')[5]).toBe(1);
    // A value exactly on an edge.
    expect(assignUniform(f64([2]), edges, 'left')[6]).toBe(1);
    expect(assignUniform(f64([2]), edges, 'right')[5]).toBe(1);
  });

  it('corrects an index that the division puts one bin too high, closed right', () => {
    // (-1.9 + 2) / 0.2 * 2 is 1.000000000000001: the edge value -1.9 ends bin 0.
    expect(assignUniform(f64([-1.9]), [-2, -1.9, -1.8], 'right')).toEqual([1, 0]);
    expect(assignUniform(f64([-1.9]), [-2, -1.9, -1.8], 'left')).toEqual([0, 1]);
  });

  it('corrects an index that the division puts one bin too low, closed right', () => {
    // Edges -0.7 + i * 0.1. The value is just above edge 8 (0.10000000000000003), but
    // (value + 0.7) / span * 10 is exactly 8, so the first guess is bin 7.
    const edges = Array.from({length: 11}, (_, i) => -0.7 + i * 0.1);
    const value = 0.10000000000000013;
    expect(value).toBeGreaterThan(edges[8]);
    const counts = assignUniform(f64([value]), edges, 'right');
    expect(counts[8]).toBe(1);
    expect(counts).toEqual(assignSearch(f64([value]), edges, 'right'));
  });

  it('falls back to binary search when the span overflows', () => {
    const edges = [-1.5e308, 0, 1.5e308];
    expect(assignUniform(f64([-1e308, 0, 1e308]), edges, 'left')).toEqual([1, 2]);
  });
});

describe('assignSearch', () => {
  it('handles unequal widths', () => {
    const edges = [0, 1, 10, 11, 100];
    expect(assignSearch(f64([0.5, 1, 9.99, 10, 50, 100]), edges, 'left')).toEqual([1, 2, 1, 2]);
    expect(assignSearch(f64([0.5, 1, 9.99, 10, 50, 100]), edges, 'right')).toEqual([2, 2, 0, 2]);
  });

  it('places the ends of 703 explicit edges (d3 282)', () => {
    const edges = Array.from({length: 703}, (_, i) => (4649 + i) / 5000);
    const counts = assignSearch(f64([0.9299999999999999, 1.07]), edges, 'left');
    expect(counts[0]).toBe(1);
    expect(counts[701]).toBe(1);
  });
});
