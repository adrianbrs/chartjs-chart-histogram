import {describe, expect, it} from 'vitest';
import type {Rule} from '../../../src/core/index.js';
import {bin, expectEdges, sum} from '../helpers.js';

function increasing(edges: readonly number[]): boolean {
  return edges.every((edge, i) => i === 0 || edge > edges[i - 1]);
}

// The rows of the product plan's edge-case tables "Data" and "Binning options" that need
// no canvas. Rows about the chart (axes, updates, groups) are M2 and M3 browser tests.
describe('edge cases: data', () => {
  it('empty array: no bins, no error', () => {
    expect(bin([])).toMatchObject({edges: [], counts: [], values: [], dropped: 0, warnings: []});
  });

  it('only null, NaN or undefined: same as empty, all dropped', () => {
    expect(bin([null, NaN, undefined])).toMatchObject({edges: [], dropped: 3, warnings: []});
  });

  it('single value: one bin of width 1 centered on it', () => {
    expect(bin([7])).toMatchObject({edges: [6.5, 7.5], counts: [1], width: 1});
    expect(bin([7], {bins: 10})).toMatchObject({edges: [6.5, 7.5], counts: [1]});
    expect(bin([7], {binWidth: 4})).toMatchObject({edges: [5, 9], counts: [1], width: 4});
  });

  it('all values identical: one bin holding all of them', () => {
    for (const bins of ['sqrt', 'sturges', 'rice', 'scott', 'fd', 'doane', 'auto', 5] as const) {
      expect(bin(Array<number>(10).fill(3), {bins})).toMatchObject({
        edges: [2.5, 3.5],
        counts: [10]
      });
    }
  });

  it('two values: bins per the rule, both counted', () => {
    const result = bin([4, 1], {bins: 'sturges'});
    expect(result.edges).toEqual([1, 2.5, 4]);
    expect(result.counts).toEqual([1, 1]);
  });

  it('negative values only: no assumption that the range includes 0', () => {
    const result = bin([-12, -21, -27, -10], {bins: 3});
    expectEdges(result.edges, [-27, -27 + 17 / 3, -27 + 34 / 3, -10], {exactEnds: true});
    expect(sum(result.counts)).toBe(4);
  });

  it('mixed valid and invalid entries: n counts only the valid ones', () => {
    const values = [1, 2, null, 3, NaN, 4, undefined, 'x'];
    // sqrt of 4 valid values is 2; of all 8 entries it would be 3.
    expect(bin(values, {bins: 'sqrt'})).toMatchObject({counts: [2, 2], dropped: 4});
  });

  it('Infinity and -Infinity: skipped, never the minimum or maximum', () => {
    expect(bin([-Infinity, 1, 2, Infinity], {bins: 1})).toMatchObject({
      edges: [1, 2],
      counts: [2],
      dropped: 2
    });
  });

  it('numeric strings are parsed; other strings are skipped', () => {
    expect(bin(['1', ' 2 ', '3e0', 'abc', '', '4px'], {bins: 1})).toMatchObject({
      edges: [1, 3],
      counts: [3],
      dropped: 3
    });
  });

  it('objects are skipped and counted as dropped', () => {
    // The chart layer reads values out of objects; the core receives numbers.
    expect(bin([{y: 1}, {}, 2, 3], {bins: 1})).toMatchObject({counts: [2], dropped: 2});
  });

  it('values with 15 to 17 significant digits: no hang, sensible bins', () => {
    const values = Array.from({length: 100}, (_, i) => Math.log2(i + 1));
    const result = bin(values);
    expect(result.counts.length).toBeLessThan(20);
    expect(sum(result.counts)).toBe(100);
    expect(bin([6.643856189774725])).toMatchObject({
      edges: [6.143856189774725, 7.143856189774725],
      counts: [1]
    });
  });

  it('tiny range, 1e-12 around 1: increasing edges, every value counted', () => {
    const values = Array.from({length: 21}, (_, i) => 1 + (i - 10) * 1e-13);
    for (const bins of ['auto', 10, 100] as const) {
      const result = bin(values, {bins});
      expect(increasing(result.edges)).toBe(true);
      expect(sum(result.counts)).toBe(21);
    }
  });

  it('huge magnitudes near 1e300: no overflow in edges or statistics', () => {
    const values = [1e300, 1.5e300, 2e300, 2.5e300, 3e300, -1e300];
    for (const bins of ['sqrt', 'sturges', 'rice', 'scott', 'fd', 'doane', 'auto'] as Rule[]) {
      const result = bin(values, {bins});
      expect(result.edges.every(Number.isFinite)).toBe(true);
      expect(increasing(result.edges)).toBe(true);
      expect(sum(result.counts)).toBe(6);
    }
    // Across the whole double range the rule widths themselves overflow.
    for (const bins of ['scott', 'fd', 'auto'] as Rule[]) {
      const result = bin([-1.7e308, 0, 1.7e308], {bins});
      expect(result.edges.every(Number.isFinite)).toBe(true);
      expect(sum(result.counts)).toBe(3);
    }
  });

  it('values near 2^53: binned, with a warning when bins are too narrow', () => {
    const values = Array.from({length: 50}, (_, i) => 2 ** 53 + 2 * i);
    const result = bin(values);
    expect(sum(result.counts)).toBe(50);
    expect(result.warnings).toEqual([]);
    // A count asks for steps under 4 units in the last place (8 here): fewer bins.
    const many = bin(values, {bins: 100});
    expect(many.warnings).toEqual(['precision']);
    expect(many.counts).toHaveLength(12);
    expect(sum(many.counts)).toBe(50);
    const narrow = bin(values, {binWidth: 1});
    expect(narrow.warnings).toEqual(['precision']);
    expect(increasing(narrow.edges)).toBe(true);
    expect(sum(narrow.counts)).toBe(50);
  });

  it('one extreme outlier: a finite count under maxBins, with a warning', () => {
    const values = [...Array.from({length: 999}, (_, i) => Math.sin(i)), 1e9];
    const result = bin(values, {bins: 'fd'});
    expect(result.counts).toHaveLength(1000);
    expect(result.warnings).toEqual(['max-bins']);
    expect(sum(result.counts)).toBe(1000);
  });

  it('small-range integers with a count rule: no empty bins from fractional widths', () => {
    const values = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3].flatMap((count, value) =>
      Array<number>(count).fill(value)
    );
    for (const bins of ['sqrt', 'sturges', 'rice', 'scott', 'fd', 'doane', 'auto'] as Rule[]) {
      const result = bin(values, {bins});
      // Each of the 10 integers is present: with at most 9 bins over [0, 9], none is empty.
      if (result.counts.length <= 9) {
        expect(
          result.counts.every((count) => count > 0),
          bins
        ).toBe(true);
      }
    }
  });

  it('1 million and 10 million values: no stack overflow', () => {
    const million = Float64Array.from({length: 1_000_000}, (_, i) => Math.sin(i));
    expect(sum(bin(million).counts)).toBe(1_000_000);
    const tenMillion = new Float64Array(10_000_000);
    for (let i = 0; i < tenMillion.length; i++) {
      tenMillion[i] = i % 1000;
    }
    expect(sum(bin(tenMillion, {bins: 'sqrt'}).counts)).toBe(10_000_000);
  });

  it('sparse array with holes: holes skipped', () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(bin([1, , 2, , 3], {bins: 1})).toMatchObject({counts: [3], dropped: 2});
  });

  it('typed arrays are accepted', () => {
    expect(bin(new Float64Array([1, 2, 3]), {bins: 1}).counts).toEqual([3]);
  });
});

describe('edge cases: binning options', () => {
  const data = [1, 2, 3, 4, 5];

  it('binWidth larger than the range: one bin', () => {
    expect(bin(data, {binWidth: 100})).toMatchObject({edges: [1, 101], counts: [5]});
  });

  it('binWidth tiny relative to the range: capped by maxBins, with a warning', () => {
    const result = bin(data, {binWidth: 1e-6});
    expect(result.warnings).toEqual(['max-bins']);
    expect(result.counts).toHaveLength(1000);
    expect(sum(result.counts)).toBe(5);
  });

  it('binWidth and a count both given: width wins', () => {
    expect(bin(data, {binWidth: 2, bins: 10}).edges).toEqual([1, 3, 5, 7]);
  });

  it('edge array and binWidth both given: edges win', () => {
    expect(bin(data, {binWidth: 2, bins: [0, 10]}).edges).toEqual([0, 10]);
  });

  it('edge array unsorted: a sorted copy is used, the caller’s array is untouched', () => {
    const edges = [5, 1, 3];
    expect(bin(data, {bins: edges}).edges).toEqual([1, 3, 5]);
    expect(edges).toEqual([5, 1, 3]);
  });

  it('edge array with duplicates: dropped with a warning', () => {
    const result = bin(data, {bins: [1, 3, 3, 5]});
    expect(result.edges).toEqual([1, 3, 5]);
    expect(result.warnings).toEqual(['duplicate-edges']);
  });

  it('edge array with one element: warning, then auto', () => {
    const result = bin(data, {bins: [3]});
    expect(result.warnings).toEqual(['invalid-edges']);
    expect(result.rule).toBe('auto');
  });

  it('edge array not covering the data: outside values are dropped', () => {
    expect(bin(data, {bins: [2, 4]})).toMatchObject({counts: [3], dropped: 2});
  });

  it('domain with min above max: swapped, with a warning', () => {
    const result = bin(data, {domain: [10, 0], bins: 2});
    expect(result.edges).toEqual([0, 5, 10]);
    expect(result.warnings).toEqual(['domain-swapped']);
  });

  it('domain with min equal to max: treated as all-equal data', () => {
    expect(bin(data, {domain: [3, 3]})).toMatchObject({edges: [2.5, 3.5], counts: [1], dropped: 4});
  });

  it('binStart above the data minimum: lower values are dropped', () => {
    expect(bin(data, {binStart: 2.5, binWidth: 1})).toMatchObject({
      edges: [2.5, 3.5, 4.5, 5.5],
      counts: [1, 1, 1],
      dropped: 2
    });
  });

  it('binStart below the data minimum: the first bin starts there', () => {
    expect(bin(data, {binStart: 0, bins: 2}).edges).toEqual([0, 2.5, 5]);
    expect(bin([5, 5], {binStart: 5, binWidth: 2}).edges).toEqual([5, 7]);
  });

  it('maximum exactly on the last edge: counted in the last bin', () => {
    expect(bin(data, {bins: 2}).counts).toEqual([2, 3]);
    expect(bin(data, {bins: [1, 3, 5]}).counts).toEqual([2, 3]);
  });

  it('fixed width, maximum on a multiple of the width: one more full bin holds it', () => {
    expect(bin(data, {binWidth: 2})).toMatchObject({edges: [1, 3, 5, 7], counts: [2, 2, 1]});
    expect(bin(data, {binWidth: 2, domain: [1, 5]}).edges).toEqual([1, 3, 5, 7]);
  });

  it('minimum on the first edge with closed right: counted in the first bin', () => {
    expect(bin(data, {bins: [1, 3, 5], closed: 'right'}).counts).toEqual([3, 2]);
  });

  it('a value on an interior edge reached through float arithmetic: the rounded edge decides', () => {
    // Edges 0, 0.1, 0.2, 0.3: the third edge is exactly the double 0.3, not 0.1 + 0.2.
    const result = bin([0, 0.1 + 0.2, 0.3, 0.4], {bins: 4});
    expect(result.edges).toEqual([0, 0.1, 0.2, 0.3, 0.4]);
    expect(result.counts).toEqual([1, 0, 0, 3]);
  });

  it('fd with an IQR of 0: falls back to sturges', () => {
    expect(bin([1, ...Array<number>(10).fill(5), 9], {bins: 'fd'}).rule).toBe('sturges');
  });

  it('scott with a standard deviation of 0: falls back to sturges', () => {
    expect(bin([5, 5, 5], {bins: 'scott', domain: [0, 10]}).rule).toBe('sturges');
  });

  it('doane with fewer than 3 values: falls back to sturges', () => {
    expect(bin([1, 2], {bins: 'doane'}).rule).toBe('sturges');
  });

  it.each([
    ['0', () => 0],
    ['NaN', () => NaN],
    ['a negative number', () => -1],
    [
      'an error',
      () => {
        throw new Error('no');
      }
    ]
  ])('a bins function that returns %s: warning, then auto', (_, bins) => {
    const result = bin(data, {bins});
    expect(result.warnings).toEqual(['callback-failed']);
    expect(result.rule).toBe('auto');
  });
});

// Counterexamples that fast-check found, kept as named cases.
describe('edge cases: found by property tests', () => {
  it('density over a bin as wide as 2^1023 does not overflow to 0', () => {
    const result = bin([0.30000000000000004, 0], {bins: [2 ** 1023, 0], stat: 'density'});
    expect(result.values).toEqual([1 / 2 ** 1023]);
  });

  it('one value at binStart near 1e300 with a width too small to add', () => {
    const result = bin([1e300], {binWidth: 0.001, binStart: 1e300});
    expect(result.warnings).toEqual(['precision']);
    expect(result.edges[0]).toBeLessThan(1e300);
    expect(result.edges[1]).toBeGreaterThan(1e300);
    expect(result.counts).toEqual([1]);
    expect(result.width).toBe(result.edges[1] - result.edges[0]);
    expect(result.width).toBeGreaterThan(0);
    expect(bin([2 ** 53 + 2], {binWidth: 0.001, binStart: 2 ** 53 + 2}).counts).toEqual([1]);
  });

  // fast-check found 1.7976931348623151e308: the bin around it overflowed to Infinity.
  it.each([Number.MAX_VALUE, 1.7976931348623151e308, -Number.MAX_VALUE, -1.7976931348623151e308])(
    'one value at %s gets finite, increasing edges',
    (value) => {
      const result = bin([value]);
      expect(result.warnings).toEqual(['precision']);
      expect(result.edges.every(Number.isFinite)).toBe(true);
      expect(result.edges[0]).toBeLessThan(result.edges[1]);
      expect(result.edges[0]).toBeLessThanOrEqual(value);
      expect(result.edges[1]).toBeGreaterThanOrEqual(value);
      expect(result.counts).toEqual([1]);
    }
  );
});
