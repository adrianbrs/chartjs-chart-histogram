import fc from 'fast-check';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {BinResult, WarningCode} from '../../../src/core/index.js';
import {binsFromRecords} from '../../../src/core/prebinned.js';
import type {RecordOptions} from '../../../src/core/prebinned.js';
import {options, values} from '../properties/arbitraries.js';

function records(
  input: unknown[],
  opts: RecordOptions = {}
): BinResult & {warnings: WarningCode[]} {
  const warnings: WarningCode[] = [];
  const result = binsFromRecords(input, {...opts, onWarn: (code) => warnings.push(code)});
  return {...result, warnings};
}

describe('binsFromRecords', () => {
  it('contiguous records', () => {
    const result = records([
      {x0: 0, x1: 10, y: 3},
      {x0: 10, x1: 20, y: 5}
    ]);
    expect(result).toEqual({
      edges: [0, 10, 20],
      counts: [3, 5],
      values: [3, 5],
      width: 10,
      rule: 'records',
      dropped: 0,
      warnings: []
    });
  });

  it('sorts unsorted records without changing the input', () => {
    const input = [
      {x0: 20, x1: 30, y: 1},
      {x0: 0, x1: 10, y: 2},
      {x0: 10, x1: 20, y: 3}
    ];
    const copy = structuredClone(input);
    expect(records(input).counts).toEqual([2, 3, 1]);
    expect(input).toEqual(copy);
  });

  it('a gap becomes a bin with a count of 0', () => {
    const result = records([
      {x0: 0, x1: 1, y: 2},
      {x0: 3, x1: 4, y: 1}
    ]);
    expect(result.edges).toEqual([0, 1, 3, 4]);
    expect(result.counts).toEqual([2, 0, 1]);
    expect(result.width).toBeNull();
  });

  it('drops an overlapping record with one warning', () => {
    const result = records([
      {x0: 0, x1: 10, y: 1},
      {x0: 5, x1: 15, y: 2},
      {x0: 8, x1: 9, y: 2},
      {x0: 10, x1: 20, y: 3}
    ]);
    expect(result.edges).toEqual([0, 10, 20]);
    expect(result.counts).toEqual([1, 3]);
    expect(result.dropped).toBe(2);
    expect(result.warnings).toEqual(['invalid-prebinned']);
  });

  it('treats edges within float noise as touching', () => {
    const result = records([
      {x0: 0.1, x1: 0.1 + 0.2, y: 1},
      {x0: 0.3, x1: 0.4, y: 1}
    ]);
    expect(result.edges).toEqual([0.1, 0.1 + 0.2, 0.4]);
    expect(result.counts).toEqual([1, 1]);
    expect(result.warnings).toEqual([]);
  });

  it('drops invalid records silently and counts them', () => {
    const result = records([
      {x0: 0, x1: 1, y: 1},
      {x0: 1, x1: 1, y: 1},
      {x0: 2, x1: 1, y: 1},
      {x0: 1, x1: 2, y: -1},
      {x0: NaN, x1: 2, y: 1},
      {x0: 1, x1: Infinity, y: 1},
      {x0: 1, x1: 2},
      null,
      5,
      {x0: '1', x1: '2', y: '4'}
    ]);
    expect(result.edges).toEqual([0, 1, 2]);
    expect(result.counts).toEqual([1, 4]);
    expect(result.dropped).toBe(8);
    expect(result.warnings).toEqual([]);
  });

  it('works without options', () => {
    expect(binsFromRecords([{x0: 0, x1: 2, y: 4}]).values).toEqual([4]);
  });

  it('no valid records give the empty result', () => {
    expect(records([])).toMatchObject({edges: [], counts: [], values: [], width: null});
    expect(records([{x0: 1, x1: 0, y: 1}])).toMatchObject({edges: [], dropped: 1});
  });

  it('applies stat and cumulative; density on unequal widths', () => {
    const input = [
      {x0: 0, x1: 1, y: 2},
      {x0: 1, x1: 3, y: 2},
      {x0: 3, x1: 7, y: 4}
    ];
    expect(records(input, {stat: 'density'}).values).toEqual([0.25, 0.125, 0.125]);
    expect(records(input, {stat: 'percent', cumulative: 'forward'}).values).toEqual([25, 50, 100]);
  });

  it('invalid stat and cumulative warn and fall back', () => {
    const result = records([{x0: 0, x1: 1, y: 2}], {stat: 'x' as never, cumulative: 1 as never});
    expect(result.values).toEqual([2]);
    expect(result.warnings).toEqual(['invalid-option', 'invalid-option']);
  });

  it('a width that overflows is reported as null', () => {
    const result = records([{x0: -1e308, x1: 1.5e308, y: 1}]);
    expect(result.width).toBeNull();
  });

  it('round trip: computeBins output as records gives the same edges, counts and values', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const bins = computeBins(input as number[], {...opts, onWarn: () => undefined});
        const asRecords = bins.counts.map((y, i) => ({
          x0: bins.edges[i],
          x1: bins.edges[i + 1],
          y
        }));
        const result = binsFromRecords(asRecords, {
          stat: opts.stat,
          cumulative: opts.cumulative,
          onWarn: () => undefined
        });
        expect(result.edges).toEqual(bins.edges);
        expect(result.counts).toEqual(bins.counts);
        expect(result.values).toEqual(bins.values);
        expect(result.dropped).toBe(0);
      })
    );
  });
});
