// SPIKE (M0): the tests of section 7 of the technical plan, run against design A.
import {BarController, Chart} from 'chart.js';
import type {ChartConfiguration, ScriptableContext} from 'chart.js';
import {acquireChart, triggerMouseEvent} from 'chartjs-test-utils';
import {describe, expect, it, vi} from 'vitest';
import {internalMembers} from '../../src/chart/internals.js';
import type {HistogramBin} from '../../src/chart/types.js';
import type {BinResult} from '../../src/core/types.js';
import {HistogramElement} from '../../src/index.js';

type Bar = HistogramElement & {
  x: number;
  y: number;
  base: number;
  width: number;
  height: number;
  horizontal: boolean;
  borderSkipped: Record<string, boolean>;
};

/** Values 0, 0.01, ..., 9.99. */
const thousand = Array.from({length: 1000}, (_, i) => i / 100);

/** Counts 5, 1, 0, 3 in the bins [0, 1), [1, 2), [2, 3), [3, 4]. */
const withEmptyBin = [0.5, 0.5, 0.5, 0.5, 0.5, 1.5, 3.5, 3.5, 3.5];
const fourEdges = [0, 1, 2, 3, 4];

function histogram(
  datasets: ChartConfiguration<'histogram'>['data']['datasets'],
  options: ChartConfiguration<'histogram'>['options'] = {}
): Chart<'histogram'> {
  const config: ChartConfiguration<'histogram'> = {
    type: 'histogram',
    data: {datasets},
    options: {animation: false, ...options}
  };
  return acquireChart(config, {canvas: {width: 512, height: 256}}) as unknown as Chart<'histogram'>;
}

function bars(chart: Chart<'histogram'>, datasetIndex = 0): Bar[] {
  return chart.getDatasetMeta(datasetIndex).data as unknown as Bar[];
}

// `Chart.getDatasetMeta()` is not generic in the chart.js types, so the `bins` meta
// extension is not visible through it.
function bins(chart: Chart<'histogram'>, datasetIndex = 0): BinResult {
  return (chart.getDatasetMeta(datasetIndex) as unknown as {bins: BinResult}).bins;
}

// `Chart<'histogram'>` does not widen to `Chart` in the chart.js types.
function pointer(chart: Chart<'histogram'>, point: Parameters<typeof triggerMouseEvent>[2]) {
  return triggerMouseEvent(chart, 'mousemove', point);
}

function centerOf(bar: Bar): {x: number; y: number} {
  const {x, y} = bar.getCenterPoint(true);
  return {x: x ?? NaN, y: y ?? NaN};
}

/** Start and end pixel of a bar along the index axis. */
function span(bar: Bar): [number, number] {
  return bar.horizontal
    ? [bar.y - bar.height / 2, bar.y + bar.height / 2]
    : [bar.x - bar.width / 2, bar.x + bar.width / 2];
}

/** Start and end pixel of the bin's edges on the index scale. */
function edgePixels(chart: Chart<'histogram'>, index: number, axis = 'x'): [number, number] {
  const {edges} = bins(chart);
  const scale = chart.scales[axis];
  const a = scale.getPixelForValue(edges[index]);
  const b = scale.getPixelForValue(edges[index + 1]);
  return [Math.min(a, b), Math.max(a, b)];
}

function expectBarsOnEdges(chart: Chart<'histogram'>, axis = 'x') {
  bars(chart).forEach((bar, index) => {
    const [start, end] = span(bar);
    const [edgeStart, edgeEnd] = edgePixels(chart, index, axis);
    expect(Math.abs(start - edgeStart)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(end - edgeEnd)).toBeLessThanOrEqual(0.5);
  });
}

describe('spike', () => {
  it('S0 every private member the controller uses exists in this Chart.js', () => {
    // Printed so a compatibility run shows which Chart.js the browser loaded.
    console.info(`Chart.js ${Chart.version}`);
    const proto = BarController.prototype as unknown as Record<string, unknown>;
    for (const name of internalMembers) {
      expect(typeof proto[name], name).toBe('function');
    }
  });

  it('S1 bars span unequal explicit edges', () => {
    const chart = histogram([
      {
        data: thousand,
        bins: [0, 1, 2, 5, 10],
        backgroundColor: (ctx: ScriptableContext<'histogram'>) =>
          (ctx.raw as HistogramBin).count > 200 ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 255)'
      }
    ]);

    expect(bars(chart)).toHaveLength(4);
    expect(bins(chart).counts).toEqual([100, 100, 300, 500]);
    expectBarsOnEdges(chart);
    // Scriptable options see the bin record as `raw`.
    expect(bars(chart).map((bar) => bar.options.backgroundColor)).toEqual([
      'rgb(0, 0, 255)',
      'rgb(0, 0, 255)',
      'rgb(255, 0, 0)',
      'rgb(255, 0, 0)'
    ]);
  });

  it('S2 bars span their edges horizontally', () => {
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {indexAxis: 'y'});

    expect(bars(chart).every((bar) => bar.horizontal)).toBe(true);
    expectBarsOnEdges(chart, 'y');
  });

  it('S2 bars span their edges on a reversed index axis', () => {
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
      scales: {x: {reverse: true}}
    });

    expectBarsOnEdges(chart);
    // Mirrored: the first bin is on the right.
    expect(bars(chart)[0].x).toBeGreaterThan(bars(chart)[3].x);
  });

  it('S3 the element count follows the bin count', () => {
    const data = Array.from({length: 100}, (_, i) => i);
    const chart = histogram([{data}]);
    expect(bars(chart)).toHaveLength(10);

    chart.data.datasets[0].data = data.slice(0, 16);
    chart.update();
    expect(bars(chart)).toHaveLength(4);

    chart.data.datasets[0].data = [];
    chart.update();
    expect(bars(chart)).toHaveLength(0);
    expect(bins(chart).edges).toEqual([]);

    // The same array, changed in place.
    const same = chart.data.datasets[0].data;
    same.push(...data.slice(0, 25));
    chart.update();
    expect(bars(chart)).toHaveLength(5);
  });

  it('S4 an option change re-bins on the same update', () => {
    const chart = histogram([{data: thousand, bins: 5}]);
    expect(bars(chart)).toHaveLength(5);

    chart.data.datasets[0].bins = 20;
    chart.update();
    expect(bars(chart)).toHaveLength(20);
    expectBarsOnEdges(chart);
  });

  it('S4 a replaced dataset object re-bins on the same update', () => {
    // What the React and Vue wrappers do: a new dataset object on every render.
    const chart = histogram([{data: thousand, bins: 5}]);

    chart.data.datasets[0] = {data: thousand, bins: 20};
    chart.update();
    expect(bars(chart)).toHaveLength(20);
  });

  it('S4 replaced chart options re-bin on the same update', () => {
    const chart = histogram([{data: thousand}], {datasets: {histogram: {bins: 8}}});
    const meta = chart.getDatasetMeta(0);
    const controller = meta.controller;
    expect(bars(chart)).toHaveLength(8);

    chart.options = {animation: false, datasets: {histogram: {bins: 20}}} as never;
    chart.update();
    // The same controller, so nothing re-created its option resolver.
    expect(chart.getDatasetMeta(0).controller).toBe(controller);
    expect(bars(chart)).toHaveLength(20);
  });

  it('S4 bins from the chart-level dataset defaults', () => {
    const chart = histogram([{data: thousand}], {datasets: {histogram: {bins: 8}}});

    expect(bars(chart)).toHaveLength(8);
  });

  it('S4 an edge array is one option, not one value per dataset', () => {
    const chart = histogram([
      {data: thousand, bins: 2},
      {data: thousand, bins: [0, 2, 4, 10]}
    ]);

    expect(bins(chart, 1).edges).toEqual([0, 2, 4, 10]);
    expect(bars(chart, 1)).toHaveLength(3);
  });

  it('S4 a bins function is called by the plugin, not as a scriptable option', () => {
    const fn = vi.fn((ctx: {values?: readonly number[]}) => (ctx.values ? 3 : 7));
    const chart = histogram([{data: thousand, bins: fn}]);

    expect(bars(chart)).toHaveLength(3);
    expect(fn).toHaveBeenCalled();
    for (const [ctx] of fn.mock.calls) {
      expect(ctx).toHaveProperty('values');
    }
  });

  it('S5 the index scale ends on the outer edges', () => {
    const chart = histogram([{data: [0.5, 2, 3.25, 9.7], bins: 4}]);
    const {edges} = bins(chart);

    expect(chart.scales.x.min).toBe(edges[0]);
    expect(chart.scales.x.max).toBe(edges[edges.length - 1]);
    expect(chart.scales.x.min).toBe(0.5);
    expect(chart.scales.x.max).toBe(9.7);
  });

  it('S6 the pointer selects bins over their full span, never empty ones', async () => {
    const chart = histogram([{data: withEmptyBin, bins: fourEdges}]);
    const area = chart.chartArea;
    const center = (index: number) =>
      (edgePixels(chart, index)[0] + edgePixels(chart, index)[1]) / 2;

    await pointer(chart, centerOf(bars(chart)[0]));
    expect(chart.getActiveElements().map((e) => e.index)).toEqual([0]);
    expect(chart.tooltip?.title).toEqual(['[0, 1)']);

    // Above the short bar of bin 1.
    await pointer(chart, {x: center(1), y: area.top + 5});
    expect(chart.getActiveElements().map((e) => e.index)).toEqual([1]);
    expect(chart.tooltip?.title).toEqual(['[1, 2)']);

    // Over the empty bin 2.
    await pointer(chart, {x: center(2), y: area.bottom - 2});
    expect(chart.getActiveElements()).toEqual([]);

    // The last bin is closed.
    await pointer(chart, centerOf(bars(chart)[3]));
    expect(chart.tooltip?.title).toEqual(['[3, 4]']);
  });

  it('S6 a wide bin next to a narrow first bin is hit anywhere along it', async () => {
    const chart = histogram([{data: [0.05, 1, 2, 3, 9], bins: [0, 0.1, 10]}]);
    const scale = chart.scales.x;
    const area = chart.chartArea;

    // Far from the wide bar's center (5), still inside its bin.
    await pointer(chart, {x: scale.getPixelForValue(9), y: area.bottom - 2});
    expect(chart.getActiveElements().map((e) => e.index)).toEqual([1]);
    expect(chart.tooltip?.title).toEqual(['[0.1, 10]']);
  });

  // Bins narrow, wide, narrow: the pointer at 9 is inside the wide bin, but nearer the
  // center of the last bin (10.05) than its own (5.05).
  const narrowWideNarrow = {data: [0.05, 1, 5, 9, 10.05], bins: [0, 0.1, 10, 10.1]};

  it('S6 index mode with intersect: true selects the bin under the pointer', async () => {
    const chart = histogram([narrowWideNarrow], {interaction: {mode: 'index', intersect: true}});

    await pointer(chart, {x: chart.scales.x.getPixelForValue(9), y: chart.chartArea.top + 5});
    expect(chart.getActiveElements().map((e) => e.index)).toEqual([1]);
  });

  it('S6 KNOWN LIMIT: with intersect: false Chart.js picks the nearest bar center', async () => {
    const chart = histogram([narrowWideNarrow], {interaction: {mode: 'index', intersect: false}});

    await pointer(chart, {x: chart.scales.x.getPixelForValue(9), y: chart.chartArea.top + 5});
    // Bin 2, not bin 1: Chart.js ranks bars by distance to their centers.
    expect(chart.getActiveElements().map((e) => e.index)).toEqual([2]);
  });

  it('S7 a bin group shares edges, across updates', () => {
    const low = Array.from({length: 11}, (_, i) => i);
    const high = Array.from({length: 16}, (_, i) => i + 5);
    const chart = histogram([
      {data: low, bins: 4, binGroup: 'g'},
      {data: high, bins: 4, binGroup: 'g'}
    ]);

    expect(bins(chart, 0).edges).toEqual([0, 5, 10, 15, 20]);
    expect(bins(chart, 1).edges).toEqual(bins(chart, 0).edges);
    expect(bins(chart, 0).counts).toEqual([5, 5, 1, 0]);

    chart.data.datasets[1].data.push(30);
    chart.update();
    expect(bins(chart, 0).edges).toEqual([0, 7.5, 15, 22.5, 30]);
    expect(bins(chart, 1).edges).toEqual(bins(chart, 0).edges);

    // A hidden member still counts toward the shared extent.
    chart.hide(1);
    chart.update();
    expect(bins(chart, 0).edges).toEqual([0, 7.5, 15, 22.5, 30]);

    // A member added later joins the group on its first update.
    chart.data.datasets.push({data: [-10, 0], bins: 4, binGroup: 'g'});
    chart.update();
    const expected = [-10, 0, 10, 20, 30];
    for (const index of [0, 1, 2]) {
      expect(bins(chart, index).edges).toEqual(expected);
    }
  });

  /** Red pixels in a 12 px run across the vertical line at `x`, at height `y`. */
  function redAcross(chart: Chart<'histogram'>, x: number, y: number): number {
    const pixels = chart.ctx.getImageData(Math.round(x) - 6, Math.round(y), 12, 1).data;
    let red = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 200 && pixels[i + 1] < 80 && pixels[i + 2] < 80) {
        red++;
      }
    }
    return red;
  }

  const bordered = {
    borderWidth: 2,
    borderColor: 'rgb(255, 0, 0)',
    backgroundColor: 'rgb(0, 0, 255)'
  };

  it('S8 neighbours share one border line, kept by the taller bar', () => {
    // Counts 5, 1, 0, 3.
    const chart = histogram([{data: withEmptyBin, bins: fourEdges, ...bordered}]);
    const [b0, b1, , b3] = bars(chart);

    // Bin 1 is shorter than bin 0, so bin 1 skips the shared side and bin 0 keeps it.
    expect(b0.borderSkipped.right).toBeFalsy();
    expect(b1.borderSkipped.left).toBe(true);
    // Bin 2 is empty, so bin 3 keeps its left border.
    expect(b3.borderSkipped.left).toBeFalsy();

    // One line across the seam, at the height of the shorter bar.
    const seam = edgePixels(chart, 0)[1];
    const red = redAcross(chart, seam, (b1.y + b1.base) / 2);
    expect(red).toBeGreaterThanOrEqual(1);
    expect(red).toBeLessThanOrEqual(3);
  });

  it('S8 a taller bar after a shorter one keeps its border above the neighbour', () => {
    // Counts 1, 5.
    const chart = histogram([{data: [0.5, 1.5, 1.5, 1.5, 1.5, 1.5], bins: [0, 1, 2], ...bordered}]);
    const [b0, b1] = bars(chart);

    expect(b0.borderSkipped.right).toBe(true);
    expect(b1.borderSkipped.left).toBeFalsy();

    // Above the short bar, the tall bar's left side still has its border.
    const seam = edgePixels(chart, 0)[1];
    expect(redAcross(chart, seam, (b1.y + b0.y) / 2)).toBeGreaterThanOrEqual(1);
    // At the height of both, still one line.
    expect(redAcross(chart, seam, (b0.y + b0.base) / 2)).toBeLessThanOrEqual(3);
  });

  it('S8 an empty bin draws nothing, even with minBarLength', () => {
    const chart = histogram([{data: withEmptyBin, bins: fourEdges, minBarLength: 5}]);
    const elements = bars(chart);
    const spies = elements.map((bar) => vi.spyOn(bar, 'draw'));

    chart.draw();

    expect(elements[2].height).toBe(0);
    expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 0, 1]);
  });

  it('S10 a histogram config type-checks', () => {
    // Compiles under `pnpm typecheck`; the runtime check is a formality.
    const config: ChartConfiguration<'histogram'> = {
      type: 'histogram',
      data: {datasets: [{data: [1, 2, 3], bins: 5, gap: 2, binGroup: 'a'}]},
      options: {elements: {histogram: {borderWidth: 1}}}
    };
    expect(config.type).toBe('histogram');
    expect(Chart.registry.getController('histogram')).toBeDefined();
  });
});
