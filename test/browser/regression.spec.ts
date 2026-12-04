/// <reference types="vite/client" />
// Highcharts and Plotly issues whose lesson is in the chart layer: several datasets,
// updates, visibility and interaction. Data and expectations come from
// test/data/issues/<id>.json; the binning-only issues are in test/unit/regression.
import {Chart} from 'chart.js';
import {acquireChart, releaseChart} from 'chartjs-test-utils';
import {describe, expect, it} from 'vitest';
import {binEdgeTicks} from '../../src/index.js';
import {active, at, bars, bins, expectBarsOnEdges, histogram, pointer} from './helpers.js';
import type {Datasets} from './helpers.js';

interface IssueDataset {
  label: string;
  values: number[] | null;
  data?: unknown[];
  options: Record<string, unknown> | null;
}

interface Issue {
  values: unknown[] | null;
  datasets: IssueDataset[] | null;
  options: Record<string, unknown> | null;
}

const issues = import.meta.glob<Issue>('../data/issues/*.json', {eager: true, import: 'default'});

function issue(id: string): Issue {
  const found = issues[`../data/issues/${id}.json`] as Issue | undefined;
  if (!found) {
    throw new Error(`no issue ${id}`);
  }
  return found;
}

/** The issue's datasets as histogram datasets. */
function datasetsOf(id: string, extra: Record<string, unknown> = {}): Datasets {
  return (issue(id).datasets ?? []).map(
    (dataset) =>
      ({
        label: dataset.label,
        data: dataset.data ?? dataset.values,
        ...dataset.options,
        ...extra
      }) as Datasets[number]
  );
}

function tooltipText(chart: Chart<'histogram'>): {title: string[]; body: string[]} {
  const tooltip = chart.tooltip;
  return {
    title: tooltip?.title ?? [],
    body: (tooltip?.body ?? []).flatMap((item) => item.lines)
  };
}

function round(values: readonly number[]): number[] {
  return values.map((value) => Math.round(value * 1e4) / 1e4);
}

describe('chart regressions', () => {
  it('hc-9128 each dataset draws bars as wide as its own bins', () => {
    const chart = histogram(datasetsOf('hc-9128'));

    expect(bins(chart, 0).counts).toEqual([9, 23, 14, 27, 16, 26, 18, 6, 5, 5, 1]);
    expect(bins(chart, 1).counts).toEqual([41, 8, 1, 7, 8, 33, 6, 23, 9, 11, 3]);
    expectBarsOnEdges(chart, 'x', 0);
    expectBarsOnEdges(chart, 'x', 1);
    expect(bars(chart, 0)[0].width / bars(chart, 1)[0].width).toBeCloseTo(1.5, 2);
  });

  it('hc-14209 an update to empty data removes every bar', () => {
    const {values, options} = issue('hc-14209');
    const chart = histogram([{data: values as number[], ...options}]);
    expect(bins(chart)).toMatchObject({edges: [1, 2.25, 3.5, 4.75, 6], counts: [3, 3, 2, 3]});

    chart.data.datasets[0].data = [];
    chart.update();
    expect(bins(chart).edges).toEqual([]);
    expect(bars(chart)).toHaveLength(0);
  });

  it('hc-15776 empty data renders with or without a title', () => {
    const {values, options} = issue('hc-15776');
    for (const title of [{display: false}, {display: true, text: ''}, {display: true}]) {
      const chart = histogram([{data: values as number[], ...options}], {plugins: {title}});
      expect(bins(chart).counts).toEqual([]);
      expect(bars(chart)).toHaveLength(0);
    }
  });

  it('hc-15819 repeated updates keep the options and the bins', () => {
    const {values, options} = issue('hc-15819');
    const chart = histogram([{label: 'H', data: values as number[], ...options}], {
      scales: {x: {display: true}, y: {display: true}}
    });
    for (let i = 0; i < 5; i++) {
      chart.update();
      chart.resize(400 + i * 20, 256);
      expect(bins(chart)).toMatchObject({edges: [50, 180], counts: [7]});
      expect(chart.data.datasets[0]).toMatchObject({label: 'H', bins: 1});
      expect(chart.scales.x.options.display).toBe(true);
      expect(bars(chart)).toHaveLength(1);
      expectBarsOnEdges(chart);
    }
  });

  it('hc-9721 pre-aggregated bins on a linear axis, ticks on the edges', () => {
    const chart = histogram(datasetsOf('hc-9721'), {
      scales: {x: {display: true, afterBuildTicks: binEdgeTicks}, y: {display: true}}
    });

    expect(bins(chart).counts).toEqual([123, 420, 650, 712, 1020, 1300, 900, 681, 351, 220]);
    expect(chart.scales.x.ticks.map((tick) => tick.value)).toEqual(
      Array.from({length: 11}, (_, i) => i * 10)
    );
    expectBarsOnEdges(chart);
  });

  it('plotly-24 replaced or extended data is binned again from scratch', () => {
    const values = issue('plotly-24').values as number[];
    const chart = histogram([{data: values, bins: 4}]);
    expect(bins(chart)).toMatchObject({edges: [1, 2, 3, 4, 5], counts: [1, 2, 3, 3]});

    const wider = [10, 20, 20, 30, 30, 30, 40, 40, 50];
    chart.data.datasets[0].data = wider;
    chart.update();
    expect(bins(chart)).toEqual(bins(histogram([{data: wider, bins: 4}])));
    expect(bins(chart)).toMatchObject({edges: [10, 20, 30, 40, 50], counts: [1, 2, 3, 3]});
    expect(chart.scales.x.min).toBe(10);

    chart.data.datasets[0].data = [...values];
    chart.update();
    chart.data.datasets[0].data.push(10, 20, 50);
    chart.update();
    expect(bins(chart).edges[0]).toBe(1);
    expect(bins(chart).edges.at(-1)).toBe(50);
  });

  it('plotly-2722 hiding and showing datasets, then hovering, works', async () => {
    const chart = histogram(datasetsOf('plotly-2722'));
    const first = bins(chart, 0);

    chart.hide(0);
    chart.hide(1);
    chart.show(1);
    chart.update();
    expect(round(bins(chart, 1).edges)).toEqual([2, 2.6667, 3.3333, 4]);
    expect(bins(chart, 1).counts).toEqual([1, 2, 3]);
    await pointer(chart, at(chart, 3.8, 0.5));
    expect(active(chart)).toEqual([[1, 2]]);

    chart.show(0);
    chart.update();
    expect(bins(chart, 0)).toEqual(first);
    expect(round(first.edges)).toEqual([1, 1.6667, 2.3333, 3]);
    expect(first.counts).toEqual([1, 2, 3]);
  });

  it('plotly-7506 a round trip through other data restores the overlaid bins', () => {
    for (const binning of [{bins: 4}, {binWidth: 2, binStart: 0}]) {
      const datasets = datasetsOf('plotly-7506', binning);
      const chart = histogram(datasets, {datasets: {histogram: {grouped: false}}});
      const a = bins(chart, 0);
      const b = bins(chart, 1);
      const original = chart.data.datasets[0].data;

      for (const other of [
        ['x', 'y', 'y'],
        [100, 150, 150, 300]
      ]) {
        chart.data.datasets[0].data = other;
        chart.update();
        if (typeof other[0] === 'string') {
          expect(bins(chart, 0).edges).toEqual([]);
          expect(bars(chart, 0)).toHaveLength(0);
        } else {
          expect(bins(chart, 0).edges.at(-1)).toBeGreaterThanOrEqual(300);
          expect(bins(chart, 0).counts.reduce((x, y) => x + y, 0)).toBe(4);
        }
        chart.data.datasets[0].data = original;
        chart.update();
        expect(bins(chart, 0)).toEqual(a);
        expect(bins(chart, 1)).toEqual(b);
      }
      if (binning.bins) {
        expect(a).toMatchObject({edges: [0, 1, 2, 3, 4], counts: [1, 2, 1, 1]});
        expect(b).toMatchObject({edges: [0, 2, 4, 6, 8], counts: [1, 2, 0, 1]});
      } else {
        expect(a.width).toBe(2);
        expect(b.width).toBe(2);
      }
    }
  });

  it('plotly-1231 a reused options object carries nothing from one chart to the next', () => {
    const options = {animation: false as const, datasets: {histogram: {bins: 2}}};
    const make = (data: unknown[]) =>
      acquireChart(
        {type: 'histogram', data: {datasets: [{data}]}, options},
        {canvas: {width: 512, height: 256}}
      ) as unknown as Chart<'histogram'>;

    for (const order of [
      [
        [1, 2, 2, 3],
        ['a', 'b', 'b']
      ],
      [
        ['a', 'b', 'b'],
        [1, 2, 2, 3]
      ]
    ]) {
      for (const data of order) {
        const chart = make(data);
        if (typeof data[0] === 'string') {
          expect(bins(chart)).toMatchObject({edges: [], dropped: 3});
          expect(bars(chart)).toHaveLength(0);
        } else {
          expect(bins(chart)).toMatchObject({edges: [1, 2, 3], counts: [1, 3]});
        }
        releaseChart(chart);
      }
    }
  });

  it('plotly-50 a group shares its bins, so a tooltip never mixes ranges', async () => {
    const chart = histogram(datasetsOf('plotly-50'), {
      interaction: {mode: 'index', intersect: false}
    });

    expect(bins(chart, 0)).toMatchObject({edges: [1, 2, 3, 4], counts: [2, 1, 1]});
    expect(bins(chart, 1)).toMatchObject({edges: [1, 2, 3, 4], counts: [0, 0, 3]});
    await pointer(chart, at(chart, 1.5, 0.1));
    const text = tooltipText(chart);
    expect(text.title).toEqual(['[1, 2)']);
    expect(text.body[0]).toBe('A: 2');
    expect(text.body.slice(1)).toEqual(text.body.length > 1 ? ['B: 0'] : []);
  });

  it('plotly-7502 moving across consecutive empty bins never leaves a stale bin', async () => {
    const {values, options} = issue('plotly-7502');
    const data = values as number[];
    const centers = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5];

    // Index mode, as in the issue: every bin in turn, empty ones included.
    const indexed = histogram([{data, ...options}], {
      interaction: {mode: 'index', intersect: false}
    });
    expect(bins(indexed)).toMatchObject({edges: [0, 1, 2, 3, 4, 5, 6], counts: [2, 0, 0, 0, 0, 2]});
    for (const [index, center] of centers.entries()) {
      await pointer(indexed, at(indexed, center, 1.5));
      expect(active(indexed), String(center)).toEqual([[0, index]]);
      expect(tooltipText(indexed).title).toEqual([
        index === 5 ? '[5, 6]' : `[${String(index)}, ${String(index + 1)})`
      ]);
    }

    // The default bin mode: the empty bins select nothing, never the previous bin.
    const binned = histogram([{data, ...options}]);
    for (const [index, center] of centers.entries()) {
      await pointer(binned, at(binned, center, 1.5));
      expect(active(binned), String(center)).toEqual(
        index === 0 || index === 5 ? [[0, index]] : []
      );
    }
  });
});
