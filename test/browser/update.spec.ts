import type {Chart} from 'chart.js';
import {describe, expect, it, vi} from 'vitest';
import type {HistogramDatasetOptions} from '../../src/index.js';
import {bars, bins, expectBarsOnEdges, histogram, thousand} from './helpers.js';
import type {Datasets} from './helpers.js';

/** Switches the chart's type, as `chart.config.type = type` does. */
function setType(chart: Chart<'histogram'>, type: string): void {
  (chart.config as {type: string}).type = type;
}

/** The bins of a fresh chart with the same datasets: what an update must reproduce. */
function fresh(datasets: Datasets, index = 0) {
  return bins(histogram(structuredClone(datasets)), index);
}

describe('updates', () => {
  it('rebins values pushed onto the data', () => {
    const chart = histogram([{data: [1, 2, 3], bins: 2}]);
    chart.data.datasets[0].data.push(9);
    chart.update();

    expect(bins(chart)).toEqual(fresh([{data: [1, 2, 3, 9], bins: 2}]));
    expectBarsOnEdges(chart);
  });

  it('rebins a replaced data array', () => {
    const chart = histogram([{data: [1, 2, 3], bins: 2}]);
    chart.data.datasets[0].data = [10, 20, 30, 40];
    chart.update();

    expect(bins(chart)).toEqual(fresh([{data: [10, 20, 30, 40], bins: 2}]));
  });

  const changes: [keyof HistogramDatasetOptions, unknown][] = [
    ['bins', 7],
    ['bins', [0, 2.5, 10]],
    ['bins', 'sqrt'],
    ['binWidth', 0.5],
    ['binStart', 3],
    ['domain', [2, 8]],
    ['closed', 'right'],
    ['maxBins', 3],
    ['stat', 'density'],
    ['cumulative', 'reverse'],
    ['weights', thousand.map((_, i) => i % 3)]
  ];

  it.each(changes)('rebins when %s changes to %j', (name, value) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chart = histogram([{data: thousand, bins: 4}]);
    (chart.data.datasets[0] as unknown as Record<string, unknown>)[name] = value;
    chart.update();

    expect(bins(chart)).toEqual(fresh([{data: thousand, bins: 4, [name]: value}]));
    expectBarsOnEdges(chart);
  });

  it('moves the bars when gap changes', () => {
    const chart = histogram([{data: thousand, bins: 4}]);
    const width = bars(chart)[0].width;
    chart.data.datasets[0].gap = 10;
    chart.update();

    expect(bars(chart)[0].width).toBeCloseTo(width - 10, 6);
  });

  it('rebins when options change at the chart level', () => {
    const chart = histogram([{data: thousand}], {datasets: {histogram: {bins: 4}}});
    chart.options = {animation: false, datasets: {histogram: {bins: 2}}};
    chart.update();

    expect(bins(chart).counts).toHaveLength(2);
  });

  it('calls onBinsComputed once per update when the data array changes', () => {
    const onBinsComputed = vi.fn();
    const chart = histogram([{data: [1, 2, 3], onBinsComputed}]);
    for (const data of [[4, 5], [6, 7, 8], [9]]) {
      onBinsComputed.mockClear();
      // What the React and Vue wrappers do: a new array, then one update.
      chart.data.datasets[0].data = data;
      chart.update();
      expect(onBinsComputed).toHaveBeenCalledTimes(1);
      expect(onBinsComputed.mock.calls[0][0]).toMatchObject({
        datasetIndex: 0,
        counts: expect.any(Array) as unknown
      });
    }
  });

  describe('switching the chart type', () => {
    it('to bar and back leaves no state behind', () => {
      const data = [1, 2, 2, 3, 3, 3];
      const chart = histogram([{data, bins: 3}]);
      chart.data.labels = ['a', 'b', 'c', 'd', 'e', 'f'];
      expect(chart.scales.x.type).toBe('linear');

      setType(chart, 'bar');
      chart.update();
      expect(chart.getDatasetMeta(0).type).toBe('bar');
      expect((chart.getDatasetMeta(0) as {bins?: unknown}).bins).toBeUndefined();
      // The bar chart sees the raw values, not the bins.
      expect(chart.getDatasetMeta(0).data).toHaveLength(6);
      expect(chart.data.datasets[0].data).toBe(data);

      setType(chart, 'histogram');
      chart.update();
      expect(chart.scales.x.type).toBe('linear');
      expect(bins(chart)).toEqual(fresh([{data, bins: 3}]));
      expectBarsOnEdges(chart);
    });

    it('from bar to histogram', () => {
      const data = [1, 2, 2, 3, 3, 3];
      const chart = histogram([{data, bins: 3}]);
      setType(chart, 'bar');
      chart.data.labels = ['a', 'b', 'c', 'd', 'e', 'f'];
      chart.update();
      setType(chart, 'histogram');
      chart.update();
      setType(chart, 'bar');
      chart.update();

      // Chart.js keeps the scale types merged at creation, so the x scale stays linear;
      // the bars are the raw values, one per entry.
      expect(chart.getDatasetMeta(0).type).toBe('bar');
      expect(chart.getDatasetMeta(0).data).toHaveLength(6);
      expect((chart.getDatasetMeta(0) as {bins?: unknown}).bins).toBeUndefined();
    });

    it('one dataset of a chart to line and back', () => {
      const chart = histogram([
        {data: [1, 2, 3], bins: 2},
        {data: [1, 2, 3], bins: 2}
      ]);
      (chart.data.datasets[1] as {type?: string}).type = 'line';
      chart.update();
      expect(chart.getDatasetMeta(1).type).toBe('line');
      expect(bins(chart, 0).edges).toEqual([1, 2, 3]);

      delete (chart.data.datasets[1] as {type?: string}).type;
      chart.update();
      expect(bins(chart, 1).edges).toEqual([1, 2, 3]);
    });
  });
});
