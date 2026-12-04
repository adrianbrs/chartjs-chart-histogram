import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {acquireChart} from 'chartjs-test-utils';
import {describe, expect, it} from 'vitest';
import {active, at, bars, bins, expectBarsOnEdges, histogram, pointer} from './helpers.js';
import type {Datasets} from './helpers.js';

function tooltipText(chart: Chart<'histogram'>): {title: string[]; body: string[]} {
  const tooltip = chart.tooltip;
  return {
    title: tooltip?.title ?? [],
    body: (tooltip?.body ?? []).flatMap((item) => item.lines)
  };
}

// A line dataset in a histogram chart; the histogram types only know histogram datasets.
const curve = {
  type: 'line',
  label: 'Curve',
  data: [
    {x: 0, y: 1},
    {x: 2, y: 3},
    {x: 4, y: 1}
  ]
} as unknown as Datasets[number];

const a = {label: 'A', data: [0.5, 0.5, 1.5], bins: [0, 1, 2]};
const b = {label: 'B', data: [1, 3, 3], bins: [0, 2, 4]};

describe('mixed charts', () => {
  it('a line dataset shares the linear index axis', () => {
    const chart = histogram([{data: [0.5, 1.5, 1.5, 2.5], bins: [0, 1, 2, 3]}, curve]);

    expectBarsOnEdges(chart);
    // The axis covers both datasets: the line reaches 4.
    expect(chart.scales.x.min).toBe(0);
    expect(chart.scales.x.max).toBe(4);
    const points = chart.getDatasetMeta(1).data;
    expect(points[1].x).toBeCloseTo(chart.scales.x.getPixelForValue(2), 6);
  });

  it('the bin mode ignores the line', async () => {
    const chart = histogram([{data: [0.5, 1.5, 1.5, 2.5], bins: [0, 1, 2, 3]}, curve]);

    await pointer(chart, at(chart, 1.5, 0.5));
    expect(active(chart)).toEqual([[0, 1]]);
  });

  describe('tooltip across histograms with different edges', () => {
    it('in index mode, each line shows its own range and the title is left out', async () => {
      const chart = histogram([a, b], {interaction: {mode: 'index', intersect: false}});

      await pointer(chart, at(chart, 0.5, 0.5));
      expect(active(chart)).toEqual([
        [0, 0],
        [1, 0]
      ]);
      expect(tooltipText(chart)).toEqual({title: [], body: ['[0, 1) A: 2', '[0, 2) B: 1']});
    });

    it('in the bin mode too', async () => {
      const chart = histogram([a, b]);

      await pointer(chart, at(chart, 1.5, 0.5));
      expect(tooltipText(chart)).toEqual({title: [], body: ['[1, 2] A: 1', '[0, 2) B: 1']});
    });

    it('the same ranges keep the default title and lines', async () => {
      const chart = histogram([a, {...b, data: [0.5], bins: [0, 1, 2]}], {
        interaction: {mode: 'index', intersect: false}
      });

      await pointer(chart, at(chart, 0.5, 0.5));
      expect(tooltipText(chart)).toEqual({title: ['[0, 1)'], body: ['A: 2', 'B: 1']});
    });

    it('a dataset without a label shows the range and the value', async () => {
      const chart = histogram([a, {data: b.data, bins: b.bins}], {
        interaction: {mode: 'index', intersect: false}
      });

      await pointer(chart, at(chart, 0.5, 0.5));
      expect(tooltipText(chart).body).toEqual(['[0, 1) A: 2', '[0, 2) 1']);
    });

    it('callbacks of the chart replace these', async () => {
      const chart = histogram([a, b], {
        interaction: {mode: 'index', intersect: false},
        plugins: {tooltip: {callbacks: {label: (item) => `#${String(item.dataIndex)}`}}}
      });

      await pointer(chart, at(chart, 0.5, 0.5));
      expect(tooltipText(chart).body).toEqual(['#0', '#0']);
    });
  });

  it('in a chart of another type, a histogram dataset keeps the default tooltip', async () => {
    const config = {
      type: 'line',
      data: {
        datasets: [
          {type: 'histogram', label: 'A', data: a.data, bins: a.bins},
          {type: 'histogram', label: 'B', data: b.data, bins: b.bins}
        ]
      },
      options: {
        animation: false,
        interaction: {mode: 'index', intersect: false},
        scales: {x: {type: 'linear', offset: false}}
      }
    } as unknown as ChartConfiguration;
    const chart = acquireChart(config, {
      canvas: {width: 512, height: 256}
    }) as unknown as Chart<'histogram'>;

    expect(bins(chart, 1).edges).toEqual([0, 2, 4]);
    expect(bars(chart, 0)).toHaveLength(2);
    await pointer(chart, at(chart, 0.5, 0.5));
    expect(tooltipText(chart)).toEqual({title: ['[0, 1)'], body: ['A: 2', 'B: 1']});
  });

  describe('overlays', () => {
    /** The alpha of each pixel along a row of the canvas, left to right. */
    function alphaRow(chart: Chart<'histogram'>, y: number, from: number, to: number): number[] {
      const data = chart.ctx.getImageData(from, y, to - from, 1).data;
      return Array.from({length: to - from}, (_, i) => data[i * 4 + 3]);
    }

    it('translucent bars that meet show no darker seam', () => {
      const data = Array.from({length: 200}, (_, i) => (i * 37) % 100);
      // No grid lines, which would show through the translucent bars.
      const chart = histogram([{data, bins: 10, backgroundColor: 'rgba(0, 0, 255, 0.5)'}], {
        scales: {x: {display: false}, y: {display: false}}
      });
      const {left, right, bottom} = chart.chartArea;
      const row = alphaRow(
        chart,
        Math.floor(bottom) - 2,
        Math.ceil(left) + 1,
        Math.floor(right) - 1
      );

      expect(new Set(row)).toEqual(new Set([row[0]]));
    });

    it('edges snap to whole pixels only when every bar is at least 2 px wide', () => {
      const wide = histogram([{data: [0, 1, 2, 3], bins: 7}]);
      for (const bar of bars(wide)) {
        expect(Number.isInteger(bar.x - bar.width / 2)).toBe(true);
      }
      const narrow = histogram([{data: [0, 1000], bins: [0, 0.001, 1000]}]);
      expect(Number.isInteger(bars(narrow)[1].x - bars(narrow)[1].width / 2)).toBe(false);
    });
  });
});
