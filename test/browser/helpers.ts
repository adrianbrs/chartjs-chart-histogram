// Helpers shared by the browser specs.
import type {Chart, ChartConfiguration} from 'chart.js';
import {acquireChart, triggerMouseEvent} from 'chartjs-test-utils';
import {expect} from 'vitest';
import type {HistogramBin} from '../../src/chart/types.js';
import type {BinResult} from '../../src/core/types.js';
import type {HistogramElement} from '../../src/index.js';

/** A histogram bar with the properties the controller sets. */
export type Bar = HistogramElement & {
  x: number;
  y: number;
  base: number;
  width: number;
  height: number;
  horizontal: boolean;
  empty: boolean;
  borderSkipped: Partial<Record<string, boolean>>;
  options: Record<string, unknown>;
};

export type Datasets = ChartConfiguration<'histogram'>['data']['datasets'];
export type Options = ChartConfiguration<'histogram'>['options'];

/** Values 0, 0.01, ..., 9.99. */
export const thousand = Array.from({length: 1000}, (_, i) => i / 100);

/** Counts 5, 1, 0, 3 in the bins [0, 1), [1, 2), [2, 3), [3, 4]. */
export const withEmptyBin = [0.5, 0.5, 0.5, 0.5, 0.5, 1.5, 3.5, 3.5, 3.5];
export const fourEdges = [0, 1, 2, 3, 4];

/**
 * A histogram chart on a 512 by 256 canvas, animation off unless `options` turns it on.
 * `plugins` are inline plugins of this chart only.
 */
export function histogram(
  datasets: Datasets,
  options: Options = {},
  canvas: {width: number; height: number} = {width: 512, height: 256},
  plugins: ChartConfiguration<'histogram'>['plugins'] = []
): Chart<'histogram'> {
  const config: ChartConfiguration<'histogram'> = {
    type: 'histogram',
    data: {datasets},
    options: {animation: false, ...options},
    plugins
  };
  return acquireChart(config, {canvas}) as unknown as Chart<'histogram'>;
}

export function bars(chart: Chart<'histogram'>, datasetIndex = 0): Bar[] {
  return chart.getDatasetMeta(datasetIndex).data as unknown as Bar[];
}

/** The records handed to Chart.js. */
export function records(chart: Chart<'histogram'>, datasetIndex = 0): HistogramBin[] {
  return (chart.getDatasetMeta(datasetIndex) as unknown as {_parsed: HistogramBin[]})._parsed;
}

// `Chart.getDatasetMeta()` is not generic in the chart.js types, so the `bins` meta
// extension is not visible through it.
export function bins(chart: Chart<'histogram'>, datasetIndex = 0): BinResult {
  return (chart.getDatasetMeta(datasetIndex) as unknown as {bins: BinResult}).bins;
}

// `Chart<'histogram'>` does not widen to `Chart` in the chart.js types.
export function asChart(chart: Chart<'histogram'>): Chart {
  return chart;
}

/** Moves the pointer to `point` and waits until the chart has handled the event. */
export function pointer(
  chart: Chart<'histogram'>,
  point: Parameters<typeof triggerMouseEvent>[2],
  type = 'mousemove'
): ReturnType<typeof triggerMouseEvent> {
  return triggerMouseEvent(asChart(chart), type, point);
}

/** The indexes of the active elements, as `[datasetIndex, index]`. */
export function active(chart: Chart<'histogram'>): [number, number][] {
  return chart.getActiveElements().map((item) => [item.datasetIndex, item.index]);
}

/** Start and end pixel of a bar along the index axis. */
export function span(bar: Bar): [number, number] {
  return bar.horizontal
    ? [bar.y - bar.height / 2, bar.y + bar.height / 2]
    : [bar.x - bar.width / 2, bar.x + bar.width / 2];
}

/** Start and end pixel of the bin's edges on the index scale. */
export function edgePixels(
  chart: Chart<'histogram'>,
  index: number,
  axis = 'x',
  datasetIndex = 0
): [number, number] {
  const {edges} = bins(chart, datasetIndex);
  const scale = chart.scales[axis];
  const a = scale.getPixelForValue(edges[index]);
  const b = scale.getPixelForValue(edges[index + 1]);
  return [Math.min(a, b), Math.max(a, b)];
}

export function expectBarsOnEdges(chart: Chart<'histogram'>, axis = 'x', datasetIndex = 0): void {
  const all = bars(chart, datasetIndex);
  expect(all.length).toBeGreaterThan(0);
  all.forEach((bar, index) => {
    const [start, end] = span(bar);
    const [edgeStart, edgeEnd] = edgePixels(chart, index, axis, datasetIndex);
    expect(Math.abs(start - edgeStart), `bar ${String(index)} start`).toBeLessThanOrEqual(0.5);
    expect(Math.abs(end - edgeEnd), `bar ${String(index)} end`).toBeLessThanOrEqual(0.5);
  });
}

/** The pixel point at value `value` on the index axis and `height` on the value axis. */
export function at(
  chart: Chart<'histogram'>,
  value: number,
  height: number,
  horizontal = false
): {x: number; y: number} {
  const index = chart.scales[horizontal ? 'y' : 'x'];
  const other = chart.scales[horizontal ? 'x' : 'y'];
  const i = index.getPixelForValue(value);
  const v = other.getPixelForValue(height);
  return horizontal ? {x: v, y: i} : {x: i, y: v};
}
