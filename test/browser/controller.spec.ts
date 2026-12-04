import {BarController} from 'chart.js';
import type {ScriptableContext} from 'chart.js';
import {acquireChart} from 'chartjs-test-utils';
import {describe, expect, it, vi} from 'vitest';
import {configMembers, internalMembers} from '../../src/chart/internals.js';
import type {HistogramBin} from '../../src/chart/types.js';
import {computeBins, getBins} from '../../src/index.js';
import type {BinCountContext, BinsComputedEvent} from '../../src/index.js';
import {
  asChart,
  bars,
  bins,
  edgePixels,
  expectBarsOnEdges,
  fourEdges,
  histogram,
  records,
  thousand,
  withEmptyBin
} from './helpers.js';

/** Counts 2, 1, 1, 3 in the bins [0, 1), [1, 2), [2, 3), [3, 4]. */
const steps = [0.5, 0.5, 1.5, 2.5, 3.5, 3.5, 3.5];

describe('Chart.js internals', () => {
  it('has every private member the controller uses', () => {
    const proto = BarController.prototype as unknown as Record<string, unknown>;
    for (const name of internalMembers) {
      expect(typeof proto[name], name).toBe('function');
    }
  });

  it('has every member of the chart config that option resolution uses', () => {
    const config = histogram([{data: thousand}]).config as unknown as Record<string, unknown>;
    for (const name of configMembers) {
      expect(typeof config[name], name).toBe('function');
    }
  });
});

describe('HistogramController', () => {
  it('renders from a type and a data array alone', () => {
    const chart = histogram([{data: thousand}]);

    expect(chart).toBeValidChart();
    const expected = computeBins(thousand);
    expect(bins(chart)).toEqual(expected);
    expect(bars(chart)).toHaveLength(expected.counts.length);
    expect(chart.scales.x.type).toBe('linear');
    expect(chart.scales.y.type).toBe('linear');
    expect(chart.scales.x.min).toBe(expected.edges[0]);
    expect(chart.scales.x.max).toBe(expected.edges[expected.edges.length - 1]);
    expect(chart.scales.y.min).toBe(0);
    expectBarsOnEdges(chart);
  });

  it('hands Chart.js one record per bin, as computeBins returns them', () => {
    const options = {bins: [0, 1, 2, 5, 10], stat: 'density'} as const;
    const chart = histogram([{data: thousand, ...options}]);
    const expected = computeBins(thousand, options);

    expect(bins(chart)).toEqual(expected);
    expect(records(chart)).toEqual(
      expected.counts.map((count, index) => ({
        x: (expected.edges[index] + expected.edges[index + 1]) / 2,
        y: expected.values[index],
        x0: expected.edges[index],
        x1: expected.edges[index + 1],
        count,
        index
      }))
    );
  });

  it('swaps x and y in the records of horizontal bars, but not the edges', () => {
    const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {indexAxis: 'y'});

    expect(records(chart)[0]).toEqual({x: 5, y: 0.5, x0: 0, x1: 1, count: 5, index: 0});
  });

  it('puts the midpoint of the largest edges on the axis without overflow', () => {
    const big = Number.MAX_VALUE;
    const chart = histogram([{data: [big / 2, big], bins: [big / 2, big]}]);

    const {x} = records(chart)[0];
    expect(Number.isFinite(x)).toBe(true);
    expect(x).toBeGreaterThan(big / 2);
    expect(x).toBeLessThan(big);
  });

  describe('bars span their bin edges', () => {
    it('vertical, unequal widths', () => {
      const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}]);
      expect(bars(chart)).toHaveLength(4);
      expectBarsOnEdges(chart);
    });

    it('horizontal', () => {
      const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {indexAxis: 'y'});
      expect(bars(chart).every((bar) => bar.horizontal)).toBe(true);
      expectBarsOnEdges(chart, 'y');
      expect(chart.scales.y.min).toBe(0);
      expect(chart.scales.y.max).toBe(10);
      expect(chart.scales.x.min).toBe(0);
    });

    it('on a reversed index axis', () => {
      const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
        scales: {x: {reverse: true}}
      });
      expectBarsOnEdges(chart);
      expect(bars(chart)[0].x).toBeGreaterThan(bars(chart)[3].x);
    });

    it.each([1, 1.25, 2])('at device pixel ratio %s', (devicePixelRatio) => {
      const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {devicePixelRatio});
      expect(chart.currentDevicePixelRatio).toBe(devicePixelRatio);
      expectBarsOnEdges(chart);
    });

    it('on an index axis narrower than the bins, without rescaling', () => {
      const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
        scales: {x: {min: 1.5, max: 6}}
      });
      expect(chart.scales.x.min).toBe(1.5);
      expect(chart.scales.x.max).toBe(6);
      expectBarsOnEdges(chart);
    });
  });

  it('ends the index axis on the outer edges', () => {
    const chart = histogram([{data: thousand, domain: [-2.5, 12.5], bins: 6}]);

    expect(bins(chart).edges[0]).toBe(-2.5);
    expect(chart.scales.x.min).toBe(-2.5);
    expect(chart.scales.x.max).toBe(12.5);
  });

  it('leaves a gap between bars, never thinner than 1 px', () => {
    const chart = histogram([{data: thousand, bins: 10, gap: 4}]);
    // Bars of at least 2 px snap their edges to whole pixels.
    const [start, end] = edgePixels(chart, 0).map(Math.round);
    expect(bars(chart)[0].width).toBeCloseTo(end - start - 4, 6);
    expect(bars(chart)[0].x).toBeCloseTo((start + end) / 2, 6);

    chart.data.datasets[0].gap = 1000;
    chart.update();
    expect(bars(chart)[0].width).toBe(1);
  });

  describe('options', () => {
    const base = {data: thousand, bins: 10};

    it.each([
      ['bins', 4],
      ['binWidth', 2.5],
      ['binStart', 0.5],
      ['domain', [2, 8]],
      ['maxBins', 3],
      ['stat', 'percent'],
      ['cumulative', 'forward']
    ] as const)('%s changes the bins after one update', (name, value) => {
      const chart = histogram([{...base}]);
      const before = structuredClone(bins(chart));

      (chart.data.datasets[0] as unknown as Record<string, unknown>)[name] = value;
      chart.update();

      expect(bins(chart)).not.toEqual(before);
      expectBarsOnEdges(chart);
    });

    it('closed changes the bins of values on an edge', () => {
      const chart = histogram([{data: [0, 1, 2, 3, 4], bins: fourEdges}]);
      expect(bins(chart).counts).toEqual([1, 1, 1, 2]);

      chart.data.datasets[0].closed = 'right';
      chart.update();
      expect(bins(chart).counts).toEqual([2, 1, 1, 1]);
    });

    it('gap changes the bar widths after one update', () => {
      const chart = histogram([{...base}]);
      const before = bars(chart)[0].width;

      chart.data.datasets[0].gap = 3;
      chart.update();

      expect(bars(chart)[0].width).toBeCloseTo(before - 3, 6);
    });

    it('onBinsComputed is called once when the chart is created', () => {
      const onBinsComputed = vi.fn();
      histogram([{data: thousand, onBinsComputed}]);
      expect(onBinsComputed).toHaveBeenCalledTimes(1);
    });

    it('onBinsComputed is called after every binning, with the result', () => {
      const onBinsComputed = vi.fn<(event: BinsComputedEvent) => void>();
      const chart = histogram([
        {data: [5], bins: 2},
        {...base, onBinsComputed}
      ]);

      expect(onBinsComputed).toHaveBeenCalled();
      const [event] = onBinsComputed.mock.calls[0];
      expect(event.chart).toBe(chart);
      expect(event.datasetIndex).toBe(1);
      expect({...event, chart: undefined, datasetIndex: undefined}).toEqual({
        ...computeBins(thousand, {bins: 10}),
        chart: undefined,
        datasetIndex: undefined
      });

      onBinsComputed.mockClear();
      chart.update();
      expect(onBinsComputed).toHaveBeenCalledTimes(1);
      chart.resize(400, 200);
      expect(onBinsComputed).toHaveBeenCalledTimes(2);
    });

    it('are read from options.datasets.histogram', () => {
      const chart = histogram([{data: thousand}], {datasets: {histogram: {bins: 5}}});
      expect(bars(chart)).toHaveLength(5);
    });

    it('are read again when the options object is replaced', () => {
      const chart = histogram([{data: thousand}]);

      chart.options = {animation: false, datasets: {histogram: {bins: 2}}};
      chart.update();

      expect(bars(chart)).toHaveLength(2);
    });

    it('a bins function receives the values, not a Chart.js context', () => {
      const count = vi.fn((context: BinCountContext) => (context.max > 5 ? 3 : 2));
      const chart = histogram([{data: thousand, bins: count}]);

      expect(count).toHaveBeenCalled();
      const [context] = count.mock.calls[0];
      expect(context.count).toBe(1000);
      expect(context.min).toBe(0);
      expect(context.max).toBe(9.99);
      expect(bars(chart)).toHaveLength(3);
    });

    it('bins and domain arrays are taken whole, not one entry per bar', () => {
      const chart = histogram([{data: thousand, bins: [0, 5, 10], domain: [0, 10]}]);
      expect(bins(chart).edges).toEqual([0, 5, 10]);
      expect(bins(chart).counts).toEqual([500, 500]);
    });

    it('bar options stay scriptable, with the bin as raw', () => {
      const seen: unknown[] = [];
      const chart = histogram([
        {
          data: thousand,
          bins: [0, 1, 2, 5, 10],
          backgroundColor: (ctx: ScriptableContext<'histogram'>) => {
            seen.push(ctx.raw);
            return (ctx.raw as HistogramBin).count > 200 ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 255)';
          }
        }
      ]);

      expect(bars(chart).map((bar) => bar.options.backgroundColor)).toEqual([
        'rgb(0, 0, 255)',
        'rgb(0, 0, 255)',
        'rgb(255, 0, 0)',
        'rgb(255, 0, 0)'
      ]);
      expect(seen).toContainEqual(records(chart)[2]);
    });
  });

  describe('data', () => {
    it('reads objects through parsing.key, y by default', () => {
      const chart = histogram([{data: [{y: 1}, {y: 2}, {y: 3}, {x: 9}], bins: [0, 2, 4]}]);
      expect(bins(chart).counts).toEqual([1, 2]);
      expect(bins(chart).dropped).toBe(1);

      chart.data.datasets[0].data = [{v: {w: 1}}, {v: {w: 3}}];
      chart.data.datasets[0].parsing = {key: 'v.w'};
      chart.update();
      expect(bins(chart).counts).toEqual([1, 1]);
    });

    it('reads the second element of [x, y] pairs', () => {
      const chart = histogram([
        {
          data: [
            [100, 1],
            [100, 3],
            [1, 2, 3]
          ] as unknown as number[],
          bins: [0, 2, 4]
        }
      ]);
      expect(bins(chart).counts).toEqual([1, 1]);
      expect(bins(chart).dropped).toBe(1);
    });

    it('counts numeric strings and drops the rest', () => {
      const chart = histogram([{data: ['1', '3', 'x', null, undefined], bins: [0, 2, 4]}]);
      expect(bins(chart).counts).toEqual([1, 1]);
      expect(bins(chart).dropped).toBe(3);
    });

    it('treats data that is not an array as empty', () => {
      const chart = histogram([{data: null as unknown as number[]}]);
      expect(bars(chart)).toHaveLength(0);
      expect(chart.data.datasets[0].data).toEqual([]);
    });
  });

  describe('empty bins', () => {
    it('have no length, even with minBarLength, and are not drawn', () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, minBarLength: 20}]);
      const all = bars(chart);
      const draws = all.map((bar) => vi.spyOn(bar, 'draw'));

      chart.draw();

      expect(all.map((bar) => bar.empty)).toEqual([false, false, true, false]);
      expect(all[2].height).toBe(0);
      expect(all[1].height).toBeGreaterThanOrEqual(20);
      expect(draws.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 0, 1]);
    });

    it('in cumulative mode, a bin with count 0 below a running total is a normal bar', () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, cumulative: 'forward'}]);
      expect(bins(chart).values).toEqual([5, 6, 6, 9]);
      expect(bars(chart)[2].empty).toBe(false);
      expect(bars(chart)[2].height).toBeGreaterThan(0);
    });
  });

  describe('shared borders', () => {
    const skips = (chart: ReturnType<typeof histogram>, side: string) =>
      bars(chart).map((bar) => bar.borderSkipped[side] === true);

    it('the shorter neighbour skips the side between them, the later one on a tie', () => {
      const chart = histogram([{data: steps, bins: fourEdges, borderWidth: 1}]);
      expect(bins(chart).counts).toEqual([2, 1, 1, 3]);
      expect(skips(chart, 'left')).toEqual([false, true, true, false]);
      expect(skips(chart, 'right')).toEqual([false, false, true, false]);
      // The base side is still skipped as the bar defaults say.
      expect(skips(chart, 'bottom')).toEqual([true, true, true, true]);
    });

    it('beside an empty bin, both sides are kept', () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, borderWidth: 1}]);
      expect(skips(chart, 'right')[1]).toBe(false);
      expect(skips(chart, 'left')[3]).toBe(false);
    });

    it('a reversed axis mirrors the sides', () => {
      const chart = histogram([{data: steps, bins: fourEdges, borderWidth: 1}], {
        scales: {x: {reverse: true}}
      });
      expect(skips(chart, 'right')).toEqual([false, true, true, false]);
      expect(skips(chart, 'left')).toEqual([false, false, true, false]);
    });

    it('horizontal bars skip top and bottom', () => {
      const chart = histogram([{data: steps, bins: fourEdges, borderWidth: 1}], {indexAxis: 'y'});
      // The y axis grows upward, so the later bin is above.
      expect(skips(chart, 'bottom')).toEqual([false, true, true, false]);
      expect(skips(chart, 'top')).toEqual([false, false, true, false]);
    });

    it('with a gap, nothing is shared', () => {
      const chart = histogram([{data: steps, bins: fourEdges, borderWidth: 1, gap: 2}]);
      expect(skips(chart, 'left')).toEqual([false, false, false, false]);
      expect(skips(chart, 'right')).toEqual([false, false, false, false]);
    });
  });

  describe('getBins', () => {
    it('returns the bins of a histogram dataset', () => {
      const chart = histogram([{data: thousand, bins: 4}]);
      expect(getBins(asChart(chart), 0)).toBe(bins(chart));
    });

    it('returns undefined for another dataset type or a missing index', () => {
      const chart = histogram([
        {data: thousand},
        {type: 'line', data: [1, 2, 3]} as unknown as {data: number[]}
      ]);
      expect(getBins(asChart(chart), 1)).toBeUndefined();
      expect(getBins(asChart(chart), 5)).toBeUndefined();
    });
  });

  it('a histogram dataset can sit in a bar chart', () => {
    const chart = acquireChart({
      type: 'bar',
      data: {datasets: [{type: 'histogram', data: thousand, bins: 4} as never]},
      options: {animation: false, scales: {x: {type: 'linear'}}}
    });
    expect(getBins(chart, 0)?.counts).toEqual([250, 250, 250, 250]);
  });
});
