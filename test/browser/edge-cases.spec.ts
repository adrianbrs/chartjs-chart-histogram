// Rows of the product plan's edge-case tables that need more than the other specs check.
import {Chart} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {HistogramController} from '../../src/index.js';
import {at, bars, bins, expectBarsOnEdges, histogram, pointer, span, thousand} from './helpers.js';

function tooltipTitle(chart: Chart<'histogram'>): string[] {
  return chart.tooltip?.title ?? [];
}

describe('edge cases', () => {
  it('empty data: the axes still render, with ticks', () => {
    const chart = histogram([{data: []}]);

    expect(bars(chart)).toHaveLength(0);
    for (const id of ['x', 'y']) {
      const scale = chart.scales[id];
      expect(scale.options.display, id).toBe(true);
      expect(scale.ticks.length, id).toBeGreaterThan(0);
      expect(scale.width + scale.height, id).toBeGreaterThan(0);
    }
    // The axis lines are drawn: the pixels along the bottom of the chart area are not blank.
    const {left, right, bottom} = chart.chartArea;
    const row = chart.ctx.getImageData(left, Math.round(bottom), right - left, 1).data;
    expect(row.some((value, i) => i % 4 === 3 && value > 0)).toBe(true);
  });

  it('bars under 1 px wide are drawn with no gaps between them', () => {
    // 2,000 bins on a chart area under 500 px: each bin is about 0.24 px wide.
    const data = Array.from({length: 4000}, (_, i) => i / 2);
    const chart = histogram(
      [{data, bins: 2000, maxBins: 2000, backgroundColor: 'rgb(0, 0, 255)'}],
      {
        scales: {x: {display: false}, y: {display: false}}
      }
    );
    const all = bars(chart);

    expect(all).toHaveLength(2000);
    expect(all[0].width).toBeLessThan(1);
    expect(all[0].width).toBeGreaterThan(0);
    expectBarsOnEdges(chart);
    // Every column of pixels under the bars is painted.
    const {left, right, bottom} = chart.chartArea;
    const row = chart.ctx.getImageData(
      Math.ceil(left),
      Math.floor(bottom) - 2,
      Math.floor(right) - Math.ceil(left),
      1
    ).data;
    for (let i = 0; i < row.length; i += 4) {
      expect(row[i + 3], `column ${String(i / 4)}`).toBeGreaterThan(0);
    }
  });

  it('a reversed index axis keeps the ranges in the tooltips', async () => {
    const chart = histogram([{data: [0.5, 1.5, 1.5, 2.5], bins: [0, 1, 2, 3]}], {
      scales: {x: {reverse: true}}
    });

    expect(bars(chart)[0].x).toBeGreaterThan(bars(chart)[2].x);
    for (const [index, title] of ['[0, 1)', '[1, 2)', '[2, 3]'].entries()) {
      await pointer(chart, at(chart, index + 0.5, 0.5));
      expect(tooltipTitle(chart)).toEqual([title]);
    }
  });

  it('a border radius on bars 2 px wide still draws every bar', () => {
    const data = Array.from({length: 1000}, (_, i) => i % 200);
    const chart = histogram(
      [{data, bins: 200, borderRadius: 10, backgroundColor: 'rgb(0, 0, 255)'}],
      {
        scales: {x: {display: false}, y: {display: false}}
      }
    );

    expect(bins(chart).counts).toHaveLength(200);
    expectBarsOnEdges(chart);
    // Chart.js clamps each corner to half the bar's width, so a rounded 2 px bar is still
    // painted at its centre, near its base.
    const {bottom} = chart.chartArea;
    for (const bar of bars(chart)) {
      const [start, end] = span(bar);
      expect(end - start).toBeLessThanOrEqual(3);
      const pixel = chart.ctx.getImageData(Math.floor(bar.x), Math.floor(bottom) - 3, 1, 1).data;
      expect(pixel[3], `bar at ${String(bar.x)}`).toBeGreaterThan(0);
    }
  });

  it('without registration, Chart.js throws its standard error', () => {
    Chart.unregister(HistogramController);
    try {
      expect(() => histogram([{data: thousand}])).toThrow(
        '"histogram" is not a registered controller.'
      );
    } finally {
      Chart.register(HistogramController);
    }
    expect(bars(histogram([{data: thousand}])).length).toBeGreaterThan(0);
  });
});
