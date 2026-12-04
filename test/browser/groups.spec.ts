import {describe, expect, it, vi} from 'vitest';
import {bars, bins, expectBarsOnEdges, histogram} from './helpers.js';
import type {Datasets} from './helpers.js';

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

const a = [1, 1, 2, 4];
const b = [3, 4, 4];

describe('binGroup', () => {
  it('two members share the edges of their pooled values', () => {
    const chart = histogram([
      {data: a, binGroup: 'g', bins: 3},
      {data: b, binGroup: 'g'}
    ]);

    expect(bins(chart, 0)).toMatchObject({edges: [1, 2, 3, 4], counts: [2, 1, 1], rule: 'count'});
    expect(bins(chart, 1)).toMatchObject({edges: [1, 2, 3, 4], counts: [0, 0, 3], rule: 'count'});
    expectBarsOnEdges(chart, 'x', 0);
    expectBarsOnEdges(chart, 'x', 1);
  });

  it('three members with disjoint ranges', () => {
    const chart = histogram([
      {data: [0, 1], binGroup: 'g', binWidth: 2},
      {data: [10, 11], binGroup: 'g'},
      {data: [20, 21], binGroup: 'g'}
    ]);
    const edges = bins(chart, 0).edges;

    expect(edges[0]).toBe(0);
    expect(edges[edges.length - 1]).toBeGreaterThan(21);
    for (const index of [1, 2]) {
      expect(bins(chart, index).edges).toEqual(edges);
    }
    expect(bins(chart, 0).width).toBe(2);
    expect(bins(chart, 1).counts.reduce((x, y) => x + y, 0)).toBe(2);
  });

  it('keeps stat and cumulative per member', () => {
    const chart = histogram([
      {data: a, binGroup: 'g', bins: 3},
      {data: b, binGroup: 'g', stat: 'percent', cumulative: 'forward'}
    ]);

    expect(bins(chart, 0).values).toEqual([2, 1, 1]);
    expect(bins(chart, 1).values).toEqual([0, 0, 100]);
  });

  it('pools weights along with values', () => {
    const chart = histogram([
      {data: [0, 10], binGroup: 'g', bins: 2, weights: [0, 1]},
      {data: [20], binGroup: 'g'}
    ]);

    // The weight-0 value still sets the extent.
    expect(bins(chart, 0)).toMatchObject({edges: [0, 10, 20], counts: [0, 1]});
    expect(bins(chart, 1).counts).toEqual([0, 1]);
  });

  it('members of other groups and ungrouped datasets keep their own bins', () => {
    const chart = histogram([
      {data: a, binGroup: 'g', bins: 3},
      {data: b, binGroup: 'h', bins: 1},
      {data: b, bins: 1}
    ]);

    expect(bins(chart, 0).edges).toEqual([1, 2, 3, 4]);
    expect(bins(chart, 1).edges).toEqual([3, 4]);
    expect(bins(chart, 2).edges).toEqual([3, 4]);
  });

  it('a hidden member stays in the pool, so hiding it moves no bars', () => {
    const chart = histogram([
      {data: a, binGroup: 'g', bins: 3},
      {data: [...b, 40], binGroup: 'g'}
    ]);
    const before = bins(chart, 0);
    const xs = bars(chart, 0).map((bar) => bar.x);

    chart.setDatasetVisibility(1, false);
    chart.update();
    expect(bins(chart, 0)).toEqual(before);
    expect(bars(chart, 0).map((bar) => bar.x)).toEqual(xs);
  });

  it('follows a member added and removed', () => {
    const datasets: Datasets = [{data: a, binGroup: 'g', bins: 3}];
    const chart = histogram(datasets);
    expect(bins(chart, 0).edges).toEqual([1, 2, 3, 4]);

    chart.data.datasets.push({data: [7], binGroup: 'g'});
    chart.update();
    expect(bins(chart, 0).edges).toEqual([1, 3, 5, 7]);
    expect(bins(chart, 1).edges).toEqual([1, 3, 5, 7]);

    chart.data.datasets.pop();
    chart.update();
    expect(bins(chart, 0).edges).toEqual([1, 2, 3, 4]);
  });

  it('the first member sets the options; a member with others warns once', () => {
    const warn = spyOnWarn();
    const chart = histogram([
      {data: [5, 6], binGroup: 'g'},
      {data: a, binGroup: 'g', bins: 3},
      {data: b, binGroup: 'g', bins: 3}
    ]);
    chart.update();

    // Dataset 0 leads with the default 'auto' rule, not a count of 3.
    expect(bins(chart, 1).rule).not.toBe('count');
    expect(bins(chart, 1).rule).toBe(bins(chart, 0).rule);
    expect(bins(chart, 1).edges).toEqual(bins(chart, 0).edges);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /dataset 1: binning options differ from those of dataset 0, the first of bin group "g".*\(group-options\)$/u
    );
  });

  it('members that leave the binning options unset do not warn', () => {
    const warn = spyOnWarn();
    const chart = histogram([
      {data: a, binGroup: 'g', bins: [0, 2, 4], closed: 'right'},
      {data: b, binGroup: 'g'},
      {data: b, binGroup: 'g', stat: 'density'}
    ]);

    expect(bins(chart, 1).edges).toEqual([0, 2, 4]);
    expect(bins(chart, 2).edges).toEqual([0, 2, 4]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('chart-level binning options apply to every member without a warning', () => {
    const warn = spyOnWarn();
    histogram(
      [
        {data: a, binGroup: 'g', binWidth: 1},
        {data: b, binGroup: 'g'}
      ],
      {datasets: {histogram: {bins: 7}}}
    );

    expect(warn).not.toHaveBeenCalled();
  });

  it('equal options, arrays included, do not warn', () => {
    const warn = spyOnWarn();
    histogram([
      {data: a, binGroup: 'g', bins: [0, 2, 4], domain: [0, 4]},
      {data: b, binGroup: 'g', bins: [0, 2, 4], domain: [0, 4]}
    ]);

    expect(warn).not.toHaveBeenCalled();
  });

  it('a member with a source pools the source values', () => {
    const chart = histogram([
      {type: 'line', data: [0, 30]} as unknown as Datasets[number],
      {data: [], source: 0, binGroup: 'g', bins: 3},
      {data: [10, 20], binGroup: 'g'}
    ]);

    expect(bins(chart, 2).edges).toEqual([0, 10, 20, 30]);
    expect(bins(chart, 2).counts).toEqual([0, 1, 1]);
  });

  it('a group with no values is empty', () => {
    const chart = histogram([
      {data: [], binGroup: 'g'},
      {data: [null], binGroup: 'g'}
    ]);

    expect(bins(chart, 0).edges).toEqual([]);
    expect(bins(chart, 1)).toMatchObject({edges: [], dropped: 1});
  });

  it('a pre-binned member ignores the group and adds nothing to it', () => {
    const chart = histogram([
      {data: a, binGroup: 'g', bins: 3},
      {data: [{x0: 100, x1: 200, y: 1}], parsing: false, binGroup: 'g'}
    ]);

    expect(bins(chart, 0).edges).toEqual([1, 2, 3, 4]);
    expect(bins(chart, 1).edges).toEqual([100, 200]);
  });
});
