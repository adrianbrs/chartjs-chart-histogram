import type {Chart} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {ownBinningOptions, sameBinning} from '../../../src/chart/groups.js';
import {resolveSource} from '../../../src/chart/source.js';
import {datasetInput, readWeights} from '../../../src/chart/values.js';

/** Just enough of a chart for the input functions: its datasets. */
function chartOf(datasets: Record<string, unknown>[]): Chart {
  return {data: {datasets}} as unknown as Chart;
}

describe('readWeights', () => {
  it('passes arrays on and reads a key from object entries', () => {
    const weights = [1, 2];
    expect(readWeights([1, 2], weights)).toBe(weights);
    expect(readWeights([{w: 3}, {w: '4'}, 5, null], 'w')).toEqual([3, '4', undefined, undefined]);
    expect(readWeights({}, 'w')).toEqual([]);
  });

  it('undefined and null mean no weights; anything else goes to the core', () => {
    expect(readWeights([1], undefined)).toBeUndefined();
    expect(readWeights([1], null)).toBeUndefined();
    expect(readWeights([1], 3)).toBe(3);
  });
});

describe('resolveSource', () => {
  const chart = chartOf([{data: [1]}, {id: 'b', data: [2]}]);

  it('finds a dataset by index or id, never itself', () => {
    expect(resolveSource(chart, 0, 1)).toEqual({index: 1, data: [2]});
    expect(resolveSource(chart, 0, 'b')).toEqual({index: 1, data: [2]});
    expect(resolveSource(chart, 1, 'b')).toBeNull();
    expect(resolveSource(chart, 1, 1)).toBeNull();
    expect(resolveSource(chart, 0, 2)).toBeNull();
    expect(resolveSource(chart, 0, 'c')).toBeNull();
    expect(resolveSource(chart, 0, {})).toBeNull();
  });
});

describe('datasetInput', () => {
  it('chooses source values, records or own values', () => {
    const chart = chartOf([{data: [{x0: 0, x1: 1, y: 2}]}, {data: [{y: 5, w: 2}]}]);
    expect(datasetInput(chart, 0, {parsing: false})).toEqual({
      kind: 'records',
      records: [{x0: 0, x1: 1, y: 2}]
    });
    expect(datasetInput(chart, 0, {source: 1, weights: 'w'})).toEqual({
      kind: 'values',
      values: [5],
      weights: [2]
    });
    expect(datasetInput(chart, 1, {})).toEqual({kind: 'values', values: [5], weights: undefined});
    expect(datasetInput(chart, 0, {source: 0})).toEqual({kind: 'missing-source'});
  });

  it('data that is not an array gives no values or records', () => {
    const chart = chartOf([{data: 'x'}]);
    expect(datasetInput(chart, 0, {parsing: false})).toEqual({kind: 'records', records: []});
    expect(datasetInput(chart, 0, {})).toMatchObject({values: []});
  });
});

describe('sameBinning', () => {
  it('compares arrays by entries and the rest by identity', () => {
    const f = () => 3;
    expect(sameBinning({bins: [0, 1], domain: [0, 1]}, {bins: [0, 1], domain: [0, 1]})).toBe(true);
    expect(sameBinning({bins: f}, {bins: f})).toBe(true);
    expect(sameBinning({bins: [0, 1]}, {bins: [0, 2]})).toBe(false);
    expect(sameBinning({bins: [0, 1]}, {bins: [0, 1, 2]})).toBe(false);
    expect(sameBinning({bins: 3}, {bins: 4})).toBe(false);
    expect(sameBinning({closed: 'left'}, {})).toBe(false);
  });

  it('compares only the options named', () => {
    expect(sameBinning({bins: 3, closed: 'left'}, {bins: 4}, ['closed'])).toBe(false);
    expect(sameBinning({bins: 3, closed: 'left'}, {bins: 4, closed: 'left'}, ['closed'])).toBe(
      true
    );
    expect(sameBinning({bins: 3}, {bins: 4}, [])).toBe(true);
  });
});

describe('ownBinningOptions', () => {
  it('lists the binning options a dataset sets', () => {
    expect(ownBinningOptions({data: [], bins: 3, maxBins: undefined, stat: 'density'})).toEqual([
      'bins'
    ]);
    expect(ownBinningOptions({domain: [0, 1], closed: 'right'})).toEqual(['domain', 'closed']);
  });
});
