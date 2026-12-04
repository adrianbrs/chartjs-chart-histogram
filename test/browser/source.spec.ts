import {describe, expect, it, vi} from 'vitest';
import {bars, bins, histogram} from './helpers.js';
import type {Datasets} from './helpers.js';

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

// A line dataset as a source. The histogram types only know histogram datasets.
function line(data: unknown[], extra: Record<string, unknown> = {}): Datasets[number] {
  return {type: 'line', data, ...extra} as unknown as Datasets[number];
}

const values = [1, 2, 2, 3, 3, 3, 4];

describe('source', () => {
  it('bins the values of the dataset at an index and ignores its own data', () => {
    const chart = histogram([line(values), {data: [100, 200], source: 0, bins: [1, 2, 3, 4]}]);

    expect(bins(chart, 1)).toMatchObject({edges: [1, 2, 3, 4], counts: [1, 2, 4], dropped: 0});
    expect(bars(chart, 1)).toHaveLength(3);
  });

  it('bins the values of the dataset with a matching id', () => {
    const chart = histogram([
      {data: [], source: 'raw', bins: [1, 2, 3, 4]},
      line(values, {id: 'raw'})
    ]);

    expect(bins(chart, 0).counts).toEqual([1, 2, 4]);
  });

  it('reads object and point data through its own parsing key', () => {
    const points = values.map((v, i) => ({x: i, y: v, n: v * 10}));
    const chart = histogram([
      line(points),
      {data: [], source: 0, bins: [1, 2, 3, 4]},
      {data: [], source: 0, bins: [10, 20, 30, 40], parsing: {key: 'n'}},
      line(values.map((v, i) => [i, v])),
      {data: [], source: 3, bins: [1, 2, 3, 4]}
    ]);

    expect(bins(chart, 1).counts).toEqual([1, 2, 4]);
    expect(bins(chart, 2).counts).toEqual([1, 2, 4]);
    expect(bins(chart, 4).counts).toEqual([1, 2, 4]);
  });

  it('reads weights from the source by index or by key', () => {
    const points = values.map((v) => ({y: v, w: 2}));
    const chart = histogram([
      line(points),
      {data: [], source: 0, bins: [1, 2, 3, 4], weights: 'w'},
      {data: [], source: 0, bins: [1, 2, 3, 4], weights: [1, 0, 0, 1, 1, 1, 0]}
    ]);

    expect(bins(chart, 1).counts).toEqual([2, 4, 8]);
    expect(bins(chart, 2).counts).toEqual([1, 0, 3]);
  });

  it('a hidden source still feeds the histogram', () => {
    const chart = histogram([line(values, {hidden: true}), {data: [], source: 0, bins: 3}]);
    const before = bins(chart, 1);

    expect(before.counts.reduce((a, b) => a + b, 0)).toBe(values.length);
    chart.setDatasetVisibility(0, true);
    chart.update();
    chart.setDatasetVisibility(0, false);
    chart.update();
    expect(bins(chart, 1)).toEqual(before);
  });

  it('follows values pushed onto the source, a replaced source array and a swapped source', () => {
    const datasets = [line([...values]), line([10, 20, 30]), {data: [], source: 0, bins: 2}];
    const chart = histogram(datasets);
    expect(bins(chart, 2).edges).toEqual([1, 2.5, 4]);

    (chart.data.datasets[0].data as number[]).push(7);
    chart.update();
    expect(bins(chart, 2).edges).toEqual([1, 4, 7]);

    chart.data.datasets[0].data = [0, 2];
    chart.update();
    expect(bins(chart, 2)).toMatchObject({edges: [0, 1, 2], counts: [1, 1]});

    (chart.data.datasets[2] as {source: number}).source = 1;
    chart.update();
    expect(bins(chart, 2)).toMatchObject({edges: [10, 20, 30], counts: [1, 2]});
  });

  it('renders empty with a warning when the source is removed', () => {
    const warn = spyOnWarn();
    const chart = histogram([{data: [], source: 'raw'}, line(values, {id: 'raw'})]);
    expect(bars(chart).length).toBeGreaterThan(0);

    chart.data.datasets.pop();
    chart.update();
    expect(bins(chart)).toMatchObject({edges: [], counts: []});
    expect(bars(chart)).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /dataset 0: source "raw" names no other.*\(source-missing\)$/u
    );
  });

  it.each([
    ['an index out of range', 5],
    ['a negative index', -1],
    ['a fraction', 0.5],
    ['an unknown id', 'nope'],
    ['itself by index', 0],
    ['itself by id', 'self'],
    ['a value of another type', true]
  ])('renders empty with a warning for %s', (_, source) => {
    const warn = spyOnWarn();
    const chart = histogram([{data: values, id: 'self', source: source as never}]);

    expect(bins(chart).edges).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/\(source-missing\)$/u);
  });

  it('a source of null is no source', () => {
    const chart = histogram([{data: values, source: null as never, bins: [1, 2, 3, 4]}]);
    expect(bins(chart).counts).toEqual([1, 2, 4]);
  });
});
