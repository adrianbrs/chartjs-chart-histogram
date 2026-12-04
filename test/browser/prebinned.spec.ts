import {describe, expect, it, vi} from 'vitest';
import {bars, bins, expectBarsOnEdges, histogram} from './helpers.js';

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

const records = [
  {x0: 0, x1: 10, y: 3},
  {x0: 10, x1: 20, y: 5},
  {x0: 20, x1: 30, y: 2}
];

describe('pre-binned records', () => {
  it('draws one bar per record on its edges, without binning', () => {
    const onBinsComputed = vi.fn();
    const chart = histogram([{data: records, parsing: false, bins: 50, onBinsComputed}]);

    expect(bins(chart)).toMatchObject({
      edges: [0, 10, 20, 30],
      counts: [3, 5, 2],
      width: 10,
      rule: 'records'
    });
    expect(bars(chart)).toHaveLength(3);
    expectBarsOnEdges(chart);
    expect(chart.scales.x.min).toBe(0);
    expect(chart.scales.x.max).toBe(30);
    expect(onBinsComputed).toHaveBeenCalled();
  });

  it('fills a gap with an empty bin', () => {
    const chart = histogram([
      {
        data: [
          {x0: 0, x1: 1, y: 2},
          {x0: 3, x1: 4, y: 1}
        ],
        parsing: false
      }
    ]);

    expect(bins(chart)).toMatchObject({edges: [0, 1, 3, 4], counts: [2, 0, 1]});
    expect(bars(chart)[1].empty).toBe(true);
  });

  it('sorts unsorted records', () => {
    const chart = histogram([{data: [...records].reverse(), parsing: false}]);
    expect(bins(chart).counts).toEqual([3, 5, 2]);
  });

  it('drops an overlapping record with a warning', () => {
    const warn = spyOnWarn();
    const chart = histogram([{data: [...records, {x0: 5, x1: 15, y: 9}], parsing: false}]);

    expect(bins(chart)).toMatchObject({counts: [3, 5, 2], dropped: 1});
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/\(invalid-prebinned\)$/u);
  });

  it('applies density on unequal widths, without the unequal-widths hint', () => {
    const warn = spyOnWarn();
    const chart = histogram([
      {
        data: [
          {x0: 0, x1: 1, y: 2},
          {x0: 1, x1: 3, y: 2},
          {x0: 3, x1: 7, y: 4}
        ],
        parsing: false,
        stat: 'density'
      }
    ]);

    expect(bins(chart).values).toEqual([0.25, 0.125, 0.125]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('hints at density for unequal widths with counts', () => {
    const warn = spyOnWarn();
    histogram([
      {
        data: [
          {x0: 0, x1: 1, y: 2},
          {x0: 1, x1: 3, y: 2}
        ],
        parsing: false
      }
    ]);

    expect(warn.mock.calls[0][0]).toMatch(/\(unequal-widths\)$/u);
  });

  it('updates from records to raw values and back', () => {
    const chart = histogram([{data: records, parsing: false}]);
    const dataset = chart.data.datasets[0];

    dataset.data = [1, 2, 2, 3];
    dataset.parsing = undefined;
    (dataset as {bins?: unknown}).bins = [0, 2, 4];
    chart.update();
    expect(bins(chart)).toMatchObject({edges: [0, 2, 4], counts: [1, 3], rule: 'edges'});
    expectBarsOnEdges(chart);

    dataset.data = records;
    dataset.parsing = false;
    chart.update();
    expect(bins(chart)).toMatchObject({edges: [0, 10, 20, 30], counts: [3, 5, 2]});
    expectBarsOnEdges(chart);
  });

  it('a chart-level parsing: false reads records too', () => {
    const chart = histogram([{data: records}], {parsing: false});
    expect(bins(chart).counts).toEqual([3, 5, 2]);
  });
});
