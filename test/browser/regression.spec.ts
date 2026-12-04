/// <reference types="vite/client" />
// Highcharts and Plotly issues whose lesson is in the chart layer: several datasets,
// updates, visibility and interaction. Data and expectations come from
// test/data/issues/<id>.json; the binning-only issues are in test/unit/regression.
import {Chart} from 'chart.js';
import {acquireChart, releaseChart} from 'chartjs-test-utils';
import {describe, expect, it} from 'vitest';
import {binEdgeTicks} from '../../src/index.js';
import {active, at, bars, bins, expectBarsOnEdges, histogram, pointer, span} from './helpers.js';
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
    // The bins of dataset 0 are 1.5 times as wide as those of dataset 1. Bars of 2 device
    // pixels or more snap to whole pixels, so each width may be off by up to one pixel.
    const width = (index: number) => {
      const {edges} = bins(chart, index);
      return edges[1] - edges[0];
    };
    expect(width(0) / width(1)).toBeCloseTo(1.5, 9);
    const [wide, narrow] = [bars(chart, 0)[0].width, bars(chart, 1)[0].width];
    expect(Math.abs(wide - 1.5 * narrow)).toBeLessThanOrEqual(2.5);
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

  it('hc-15911 the axis and its ticks reach the last edge', () => {
    const {values, options} = issue('hc-15911');
    const chart = histogram([{data: values as number[], ...options}]);
    const {edges, counts} = bins(chart);

    expect(edges).toHaveLength(11);
    expect(edges[0]).toBe(1);
    expect(edges[10]).toBe(30777);
    expect(counts).toEqual([62, 9, 5, 1, 1, 1, 0, 4, 3, 2]);
    const x = chart.scales.x;
    expect([x.min, x.max]).toEqual([1, 30777]);
    // The ticks are round values and reach the last bin: the last one is within one step
    // of the last edge.
    const tickValues = x.ticks.map((tick) => tick.value);
    const step = tickValues[1] - tickValues[0];
    expect(tickValues.at(-1)).toBe(30000);
    expect(30777 - (tickValues.at(-1) ?? 0)).toBeLessThan(step);
    expectBarsOnEdges(chart);
    // The last bar ends on the right edge of the chart area, give or take the snap to
    // whole pixels.
    const last = bars(chart)[9];
    expect(Math.abs(span(last)[1] - chart.chartArea.right)).toBeLessThanOrEqual(0.5);
  });

  it.each([
    ['x', false],
    ['y', true]
  ] as const)('hc-11955 the first bar is whole, indexAxis %s', (indexAxis, horizontal) => {
    const {values, options} = issue('hc-11955');
    const chart = histogram([{data: values as number[], ...options}], {indexAxis});
    const {edges, counts} = bins(chart);

    expect(counts).toEqual([1, 7, 11, 14, 24, 37, 13, 18, 10, 9, 3, 2, 1]);
    expect(edges[0]).toBe(2);
    expect(edges[13]).toBeCloseTo(4.4, 12);
    const scale = chart.scales[indexAxis];
    expect(scale.min).toBe(2);
    expect(scale.max).toBe(edges[13]);
    expectBarsOnEdges(chart, indexAxis);
    // Every bar lies inside the chart area, the first one included.
    const area = chart.chartArea;
    for (const bar of bars(chart)) {
      const [start, end] = span(bar);
      const [low, high] = horizontal ? [area.top, area.bottom] : [area.left, area.right];
      expect(start).toBeGreaterThanOrEqual(low - 0.5);
      expect(end).toBeLessThanOrEqual(high + 0.5);
    }
  });

  it('hc-7604 bars and an overlay line stay on their values through resizes', () => {
    const {values, options} = issue('hc-7604');
    const line = {
      type: 'line',
      data: [
        {x: 2765, y: 0},
        {x: 2786.5, y: 5},
        {x: 2808, y: 0}
      ]
    } as unknown as Datasets[number];
    const chart = histogram([{data: values as number[], ...options}, line]);

    expect(bins(chart)).toMatchObject({counts: [5, 3, 1]});
    expect(bins(chart).edges[0]).toBe(2765);
    expect(bins(chart).edges[3]).toBe(2808);
    for (const width of [300, 600, 900, 512]) {
      chart.resize(width, 256);
      expectBarsOnEdges(chart);
      const points = chart.getDatasetMeta(1).data;
      for (const [i, point] of points.entries()) {
        const {x} = (line.data as {x: number}[])[i];
        expect(point.x, `width ${String(width)}`).toBeCloseTo(
          chart.scales.x.getPixelForValue(x),
          6
        );
      }
    }
  });

  it('hc-5883 pre-binned bars with gap 0 meet without a space', () => {
    const chart = histogram(datasetsOf('hc-5883'));
    const all = bars(chart);

    expect(all).toHaveLength(3);
    expect([chart.scales.x.min, chart.scales.x.max]).toEqual([1, 5]);
    expectBarsOnEdges(chart);
    for (let i = 1; i < all.length; i++) {
      expect(span(all[i])[0]).toBeCloseTo(span(all[i - 1])[1], 6);
    }
  });

  it('hc-23857 an exported image renders without an error', () => {
    const {values, options} = issue('hc-23857');
    const chart = histogram([{data: values as number[], ...options}]);
    const {counts} = bins(chart);

    expect(counts).toHaveLength(15);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(200);
    // The server-side render of the same data is in test/integration/node-canvas.
    expect(chart.toBase64Image()).toMatch(/^data:image\/png;base64,/u);
  });

  it('plotly-5848 each tooltip shows the edges of its own bin', async () => {
    const {values, options} = issue('plotly-5848');
    const chart = histogram([{data: values as number[], ...options}]);

    expect(bins(chart)).toMatchObject({edges: [0, 50, 100, 150, 200], counts: [3, 3, 3, 2]});
    const titles = ['[0, 50)', '[50, 100)', '[100, 150)', '[150, 200]'];
    for (const [index, title] of titles.entries()) {
      await pointer(chart, at(chart, index * 50 + 25, 1));
      expect(tooltipText(chart).title).toEqual([title]);
    }
  });

  it('plotly-2738 a cumulative tooltip names the upper edge', async () => {
    const {values, options} = issue('plotly-2738');
    const chart = histogram([{label: 'Values', data: values as number[], ...options}]);

    expect(bins(chart)).toMatchObject({edges: [0, 2, 4], counts: [2, 1], values: [2, 3]});
    await pointer(chart, at(chart, 1, 1));
    expect(tooltipText(chart)).toEqual({title: ['≤ 2'], body: ['Values: 2']});
    await pointer(chart, at(chart, 3, 1));
    expect(tooltipText(chart)).toEqual({title: ['≤ 4'], body: ['Values: 3']});
  });

  it('plotly-2020 resizing a chart of two histograms keeps their bins', () => {
    const chart = histogram(datasetsOf('plotly-2020', {bins: 4}));
    const expected = {edges: [0, 1, 2, 3, 4], counts: [12, 63, 2, 23]};

    expect(bins(chart, 0)).toMatchObject(expected);
    expect(bins(chart, 1)).toMatchObject(expected);
    for (const [width, height] of [
      [500, 300],
      [500, 150],
      [700, 400]
    ]) {
      chart.resize(width, height);
      expect(bins(chart, 0)).toMatchObject(expected);
      expect(bins(chart, 1)).toMatchObject(expected);
      expectBarsOnEdges(chart, 'x', 0);
      expectBarsOnEdges(chart, 'x', 1);
    }
  });

  it('plotly-6200 a logarithmic bin axis draws bars on the edges, from an edge at 0', async () => {
    const {values, options} = issue('plotly-6200');
    const chart = histogram([{data: values as number[], ...options}], {
      scales: {x: {type: 'logarithmic'}}
    });
    const x = chart.scales.x;

    expect(x.type).toBe('logarithmic');
    expect(bins(chart)).toMatchObject({edges: [0, 10, 20, 30, 40], counts: [5, 1, 1, 1]});
    // 0 has no place on a log axis: the first bar starts where the axis does.
    expect(span(bars(chart)[0])[0]).toBeCloseTo(chart.chartArea.left, 0);
    for (const index of [1, 2, 3]) {
      const [start, end] = span(bars(chart)[index]);
      expect(start).toBeCloseTo(x.getPixelForValue(index * 10), 0);
      expect(end).toBeCloseTo(x.getPixelForValue(index * 10 + 10), 0);
    }
    await pointer(chart, at(chart, 25, 0.5));
    expect(active(chart)).toEqual([[0, 2]]);
  });

  describe('stacked histograms', () => {
    const stacked = {scales: {x: {stacked: true}, y: {stacked: true}}};

    it('plotly-4648 every tooltip item of a stack shows the same range', async () => {
      const chart = histogram(datasetsOf('plotly-4648'), {
        ...stacked,
        interaction: {mode: 'index', intersect: false}
      });

      for (const index of [0, 1]) {
        expect(bins(chart, index)).toMatchObject({
          edges: [40, 45, 50, 55, 60],
          counts: [1, 1, 1, 1]
        });
      }
      const titles = ['[40, 45)', '[45, 50)', '[50, 55)', '[55, 60]'];
      for (const [index, title] of titles.entries()) {
        await pointer(chart, at(chart, 42.5 + index * 5, 0.5));
        const text = tooltipText(chart);
        expect(text.title).toEqual([title]);
        expect(text.body).toEqual(['A: 1', 'B: 1']);
      }
    });

    it('plotly-1864 datasets of different sizes stack on the same bins', () => {
      const chart = histogram(datasetsOf('plotly-1864'), stacked);

      expect(bins(chart, 0)).toMatchObject({edges: [0, 1, 2, 3, 4], counts: [1, 2, 2, 1]});
      expect(bins(chart, 1)).toMatchObject({edges: [0, 1, 2, 3, 4], counts: [0, 1, 1, 1]});
      const lower = bars(chart, 0);
      const upper = bars(chart, 1);
      for (const index of [1, 2, 3]) {
        expect(span(upper[index])).toEqual(span(lower[index]));
        expect(upper[index].base).toBeCloseTo(lower[index].y, 6);
      }
    });
  });
});
