import type {Chart} from 'chart.js';
import {describe, expect, it, vi} from 'vitest';
import {computeDensity} from '../../src/core/index.js';
import type {DensityOptions, Stat} from '../../src/core/index.js';
import {active, bins, histogram, pointer, thousand} from './helpers.js';
import type {Datasets} from './helpers.js';

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

// A density dataset. The histogram chart's types only know histogram datasets.
function density(extra: Record<string, unknown>): Datasets[number] {
  return {type: 'histogramDensity', data: [], ...extra} as unknown as Datasets[number];
}

function line(data: unknown[], extra: Record<string, unknown> = {}): Datasets[number] {
  return {type: 'line', data, ...extra} as unknown as Datasets[number];
}

/** The points of a density dataset, as Chart.js parsed them. */
function curve(chart: Chart<'histogram'>, datasetIndex: number): {x: number; y: number}[] {
  return (chart.getDatasetMeta(datasetIndex) as unknown as {_parsed: {x: number; y: number}[]})
    ._parsed;
}

/** The core's curve over the histogram's bin range. */
function expected(
  values: readonly number[],
  edges: readonly number[],
  options: DensityOptions = {}
): {x: number[]; y: number[]} {
  return computeDensity(values, {
    ...options,
    domain: [edges[0], edges[edges.length - 1]],
    onWarn: () => undefined
  });
}

const skewed = thousand.map((value) => value ** 2 / 10);

describe('density', () => {
  it('draws a kernel density estimate over the bin range of its source', () => {
    const chart = histogram([{data: thousand, binWidth: 1, stat: 'density'}, density({source: 0})]);
    const {edges} = bins(chart);
    const points = curve(chart, 1);
    const core = expected(thousand, edges);

    expect(points).toHaveLength(512);
    expect(points[0].x).toBe(edges[0]);
    expect(points[511].x).toBe(edges[edges.length - 1]);
    expect(points.map((point) => point.y)).toEqual(core.y);
    expect(chart.getDatasetMeta(1).data).toHaveLength(512);
  });

  it('scales the curve to each statistic of its source', () => {
    // 1,000 values in bins of width 0.5.
    const factors: Record<Stat, number> = {
      density: 1,
      relative: 0.5,
      percent: 50,
      count: 500
    };
    for (const [stat, factor] of Object.entries(factors) as [Stat, number][]) {
      const chart = histogram([{data: thousand, binWidth: 0.5, stat}, density({source: 0})]);
      const core = expected(thousand, bins(chart).edges);
      curve(chart, 1).forEach((point, i) => {
        expect(point.y, `${stat} at ${String(i)}`).toBeCloseTo(core.y[i] * factor, 10);
      });
    }
  });

  it('uses the total weight in the bins and the weights of its source', () => {
    const weights = thousand.map((_, i) => (i % 3) + 1);
    // Values above 8 fall outside the bins and must not count.
    const chart = histogram([
      {data: thousand, weights, bins: [0, 2, 4, 6, 8]},
      density({source: 0})
    ]);
    const {counts, edges} = bins(chart);
    const total = counts.reduce((sum, count) => sum + count, 0);
    const kept = thousand.filter((value) => value <= 8);
    const core = computeDensity(kept, {
      weights: weights.slice(0, kept.length),
      domain: [0, 8],
      onWarn: () => undefined
    });

    expect(edges).toEqual([0, 2, 4, 6, 8]);
    curve(chart, 1).forEach((point, i) => {
      expect(point.y).toBeCloseTo(core.y[i] * total * 2, 8);
    });
  });

  it('reads curve, bandwidth and points', () => {
    const chart = histogram([
      {data: skewed, binWidth: 1, stat: 'density'},
      density({source: 0, bandwidth: 'silverman', points: 50}),
      density({source: 0, bandwidth: 0.25, points: 50}),
      density({source: 0, curve: 'normal', points: 50})
    ]);
    const {edges} = bins(chart);

    expect(curve(chart, 1).map((p) => p.y)).toEqual(
      expected(skewed, edges, {bandwidth: 'silverman', points: 50}).y
    );
    expect(curve(chart, 2).map((p) => p.y)).toEqual(
      expected(skewed, edges, {bandwidth: 0.25, points: 50}).y
    );
    expect(curve(chart, 3).map((p) => p.y)).toEqual(
      expected(skewed, edges, {curve: 'normal', points: 50}).y
    );
  });

  it('names its source by id, before or after it', () => {
    const chart = histogram([
      density({source: 'heights', points: 20}),
      {id: 'heights', data: thousand, bins: 10, stat: 'density'}
    ]);

    expect(curve(chart, 0).map((p) => p.y)).toEqual(
      expected(thousand, bins(chart, 1).edges, {points: 20}).y
    );
  });

  it('follows updates of its source', () => {
    const chart = histogram([
      {data: thousand, binWidth: 1, stat: 'density'},
      density({source: 0, points: 20})
    ]);
    const before = curve(chart, 1).map((p) => p.y);

    chart.data.datasets[0].data = skewed;
    chart.update();
    const {edges} = bins(chart);
    expect(curve(chart, 1).map((p) => p.y)).toEqual(expected(skewed, edges, {points: 20}).y);
    expect(curve(chart, 1).map((p) => p.y)).not.toEqual(before);

    // New options of the source: the curve spans the new bin range.
    (chart.data.datasets[0] as {domain?: [number, number]}).domain = [2, 5];
    chart.update();
    const moved = bins(chart).edges;
    expect(moved[0]).toBe(2);
    expect(curve(chart, 1)[0].x).toBe(2);
    expect(curve(chart, 1)[19].x).toBe(moved[moved.length - 1]);
  });

  it('is drawn when its source is hidden, and hides on its own', () => {
    const chart = histogram([{data: thousand, bins: 10}, density({source: 0, points: 20})]);
    chart.setDatasetVisibility(0, false);
    chart.update();

    expect(curve(chart, 1)).toHaveLength(20);
    expect(chart.getDatasetMeta(1).visible).toBe(true);
    chart.setDatasetVisibility(1, false);
    chart.update();
    expect(chart.getDatasetMeta(1).visible).toBe(false);
  });

  it('extends the value axis to the peak of the curve', () => {
    // Two clusters with a narrow bandwidth: the curve peaks above the bars.
    const data = [...Array<number>(50).fill(1), ...Array<number>(50).fill(9), 5];
    const chart = histogram([
      {data, bins: [0, 10], stat: 'density'},
      density({source: 0, bandwidth: 0.1, points: 200})
    ]);
    const peak = Math.max(...curve(chart, 1).map((p) => p.y));

    expect(peak).toBeGreaterThan(0.1);
    expect(chart.scales.y.max).toBeGreaterThanOrEqual(peak);
  });

  it('draws horizontally with indexAxis y', () => {
    const chart = histogram(
      [{data: thousand, binWidth: 1, stat: 'density'}, density({source: 0, points: 20})],
      {indexAxis: 'y'}
    );
    const points = curve(chart, 1);
    const {edges} = bins(chart);

    expect(points[0].y).toBe(edges[0]);
    expect(points[19].y).toBe(edges[edges.length - 1]);
    expect(points.map((p) => p.x)).toEqual(expected(thousand, edges, {points: 20}).y);
  });

  it('draws a monotone curve, which the user can turn off', () => {
    type Line = {options: {cubicInterpolationMode: string}; points: {cp1y?: number}[]};
    const chart = histogram([
      {data: thousand, binWidth: 1, stat: 'density'},
      density({source: 0, points: 20}),
      density({source: 0, points: 20, cubicInterpolationMode: 'default'})
    ]);
    const smooth = chart.getDatasetMeta(1).dataset as unknown as Line;
    const straight = chart.getDatasetMeta(2).dataset as unknown as Line;

    // Off Chart.js's fast path, which notches a line of many points at high pixel ratios.
    expect(smooth.options.cubicInterpolationMode).toBe('monotone');
    // Every point after the first has a control point on its way in.
    expect(smooth.points.slice(1).every((point) => Number.isFinite(point.cp1y))).toBe(true);
    expect(straight.options.cubicInterpolationMode).toBe('default');
    // Monotone control points never go below the zero line.
    const zero = chart.scales.y.getPixelForValue(0);
    expect(smooth.points.slice(1).every((point) => (point.cp1y ?? NaN) <= zero + 1e-6)).toBe(true);
  });

  it('uses the edges of the bin group of its source', () => {
    const chart = histogram([
      {data: [0, 1, 2, 3], binGroup: 'g', bins: 4},
      {data: [2, 3, 4, 8], binGroup: 'g', stat: 'density'},
      density({source: 1, points: 10})
    ]);
    const points = curve(chart, 2);

    expect(bins(chart, 1).edges).toEqual([0, 2, 4, 6, 8]);
    expect([points[0].x, points[9].x]).toEqual([0, 8]);
  });

  it('is not picked by the bin interaction mode, and its points are hidden', async () => {
    const chart = histogram([{data: thousand, bins: 10}, density({source: 0, points: 20})]);
    const point = chart.getDatasetMeta(1).data[10] as unknown as {options: {radius: number}};

    expect(point.options.radius).toBe(0);
    await pointer(chart, {x: chart.chartArea.left + 100, y: chart.chartArea.top + 10});
    expect(active(chart).map(([datasetIndex]) => datasetIndex)).toEqual([0]);
  });

  it('warns and draws nothing for a source that is missing or not a histogram', () => {
    const warn = spyOnWarn();
    const chart = histogram([
      {data: thousand},
      line([1, 2, 3], {id: 'line'}),
      density({source: 'line'}),
      density({source: 'nothing'})
    ]);

    expect(curve(chart, 2)).toEqual([]);
    expect(curve(chart, 3)).toEqual([]);
    expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringMatching(
        /dataset 2: source "line" names no histogram dataset.*\(source-missing\)$/u
      )
    ]);
  });

  it('warns and draws nothing when no factor scales the curve to the bars', () => {
    const warn = spyOnWarn();
    const cumulative = histogram([
      {data: thousand, bins: 10, cumulative: 'forward'},
      density({source: 0})
    ]);
    const unequal = histogram([
      {data: thousand, bins: [0, 1, 2, 5, 10], stat: 'percent'},
      density({source: 0})
    ]);
    const unequalDensity = histogram([
      {data: thousand, bins: [0, 1, 2, 5, 10], stat: 'density'},
      density({source: 0})
    ]);

    expect(curve(cumulative, 1)).toEqual([]);
    expect(curve(unequal, 1)).toEqual([]);
    expect(curve(unequalDensity, 1)).toHaveLength(512);
    const codes = warn.mock.calls.map((call) => /\((.*)\)$/u.exec(String(call[0]))?.[1]);
    expect(codes).toEqual(['density-scale', 'density-scale']);
  });

  it('warns about a pre-binned source, degenerate values and invalid options', () => {
    const warn = spyOnWarn();
    const prebinned = histogram([
      {data: [{x0: 0, x1: 1, y: 3}], parsing: false},
      density({source: 0})
    ]);
    const constant = histogram([{data: [5, 5, 5]}, density({source: 0})]);
    const invalid = histogram([{data: thousand}, density({source: 0, points: -1, points2: 0})]);

    expect(curve(prebinned, 1)).toEqual([]);
    expect(curve(constant, 1)).toEqual([]);
    expect(curve(invalid, 1)).toHaveLength(512);
    const messages = warn.mock.calls.map((call) => String(call[0]));
    expect(messages).toEqual([
      expect.stringMatching(
        /dataset 1: the histogram of dataset 0 is pre-binned.*\(density-degenerate\)$/u
      ),
      expect.stringMatching(/dataset 1: fewer than 2 distinct values.*\(density-degenerate\)$/u),
      expect.stringMatching(/dataset 1: points must be.*\(invalid-option\)$/u)
    ]);
  });

  it('draws nothing for an empty source or one whose own source is missing', () => {
    const warn = spyOnWarn();
    const empty = histogram([{data: []}, density({source: 0})]);
    const orphan = histogram([{data: [], source: 'nothing'}, density({source: 0})]);

    expect(curve(empty, 1)).toEqual([]);
    expect(curve(orphan, 1)).toEqual([]);
    // Only the histogram warns about its own missing source.
    expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringMatching(/dataset 0: .*\(source-missing\)$/u)
    ]);
  });

  it('gives a density dataset without data an empty array', () => {
    const chart = histogram([
      {data: thousand, bins: 10},
      {type: 'histogramDensity', source: 0} as unknown as Datasets[number]
    ]);

    expect(chart.data.datasets[1].data).toEqual([]);
    expect(curve(chart, 1)).toHaveLength(512);
  });
});
