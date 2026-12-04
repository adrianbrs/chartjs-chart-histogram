import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {
  active,
  at,
  bars,
  bins,
  expectBarsOnEdges,
  fourEdges,
  histogram,
  pointer,
  withEmptyBin
} from './helpers.js';

const hundred = Array.from({length: 100}, (_, i) => i);

/** Where each bar ends up, rounded to a hundredth of a pixel. */
function geometry(chart: Chart<'histogram'>): number[][] {
  return bars(chart).map((bar) =>
    [bar.x, bar.y, bar.base, bar.width, bar.height].map((n) => Math.round(n * 100) / 100)
  );
}

describe('lifecycle', () => {
  it('rebins data changed in place', () => {
    const chart = histogram([{data: hundred.slice(0, 16), bins: 4}]);
    expect(bins(chart).counts).toEqual([4, 4, 4, 4]);

    chart.data.datasets[0].data.push(16, 17, 18, 19);
    chart.update();
    expect(bins(chart).counts).toEqual([5, 5, 5, 5]);
    expectBarsOnEdges(chart);

    chart.data.datasets[0].data.splice(0, 10);
    chart.update();
    expect(bins(chart).edges[0]).toBe(10);
    expectBarsOnEdges(chart);
  });

  it('follows the element count when the bin count changes', () => {
    const chart = histogram([{data: hundred}]);
    expect(bars(chart)).toHaveLength(bins(chart).counts.length);

    chart.data.datasets[0].data = hundred.slice(0, 16);
    chart.update();
    expect(bars(chart)).toHaveLength(bins(chart).counts.length);
    expectBarsOnEdges(chart);
  });

  it('rebins replaced data and rescales the axis to wider data', () => {
    const chart = histogram([{data: hundred, bins: 10}]);
    expect(chart.scales.x.max).toBe(99);

    chart.data.datasets[0].data = [...hundred, 500];
    chart.update();
    expect(chart.scales.x.max).toBe(500);
    expectBarsOnEdges(chart);

    chart.data.datasets[0] = {data: [1, 2, 3], bins: 3};
    chart.update();
    expect(bins(chart).counts).toEqual([1, 1, 1]);
    expect(chart.scales.x.min).toBe(1);
    expect(chart.scales.x.max).toBe(3);
  });

  it('renders nothing once the data is emptied, and again when it comes back', () => {
    const chart = histogram([{data: hundred, bins: 5}]);

    chart.data.datasets[0].data = [];
    chart.update();
    expect(bars(chart)).toHaveLength(0);
    expect(bins(chart).edges).toEqual([]);
    expect(chart).toBeValidChart();

    chart.data.datasets[0].data = hundred;
    chart.update();
    expect(bars(chart)).toHaveLength(5);
    expectBarsOnEdges(chart);
  });

  it('hides and shows a dataset', async () => {
    const chart = histogram([
      {data: withEmptyBin, bins: fourEdges},
      {data: [10, 20], bins: [10, 15, 20]}
    ]);
    expect(chart.scales.x.max).toBe(20);

    chart.hide(1);
    chart.update();
    expect(chart.scales.x.max).toBe(4);
    await pointer(chart, at(chart, 0.5, 0.1));
    expect(active(chart)).toEqual([[0, 0]]);

    chart.show(1);
    chart.update();
    expect(chart.scales.x.max).toBe(20);
    expectBarsOnEdges(chart, 'x', 0);
    expectBarsOnEdges(chart, 'x', 1);
  });

  it('keeps the bars on their edges after a resize', () => {
    const chart = histogram([{data: hundred, bins: [0, 10, 50, 99]}]);

    chart.resize(300, 150);
    expect(chart.width).toBe(300);
    expectBarsOnEdges(chart);
  });

  it('draws again after a destroy and re-create on the same canvas', () => {
    const chart = histogram([{data: hundred, bins: 4}]);
    const canvas = chart.canvas;
    const config: ChartConfiguration<'histogram'> = {
      type: 'histogram',
      data: {datasets: [{data: hundred, bins: 5}]},
      options: {animation: false, responsive: false}
    };
    chart.destroy();

    const again = new Chart(canvas, config);
    try {
      expect(bars(again)).toHaveLength(5);
      expectBarsOnEdges(again);
    } finally {
      again.destroy();
    }
  });

  it('creates and destroys 200 charts on one canvas without leaking', () => {
    const canvas = histogram([{data: hundred}]).canvas;
    Chart.getChart(canvas)?.destroy();
    const before = Object.keys(Chart.instances).length;
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.error);
    window.addEventListener('error', onError);
    try {
      for (let i = 0; i < 200; i++) {
        const chart = new Chart(canvas, {
          type: 'histogram',
          data: {datasets: [{data: hundred, bins: 1 + (i % 20)}]},
          options: {animation: false, responsive: false}
        });
        expect(bars(chart)).toHaveLength(1 + (i % 20));
        chart.destroy();
      }
    } finally {
      window.removeEventListener('error', onError);
    }

    expect(Object.keys(Chart.instances)).toHaveLength(before);
    expect(Chart.getChart(canvas)).toBeUndefined();
    expect(errors).toEqual([]);
  });

  it('ends an animation on the same geometry as no animation', async () => {
    const data = [{data: withEmptyBin, bins: fourEdges, borderWidth: 1}];
    const still = histogram(structuredClone(data));
    let done: () => void = () => undefined;
    const finished = new Promise<void>((resolve) => {
      done = resolve;
    });
    const animated = histogram(structuredClone(data), {
      animation: {
        duration: 50,
        onComplete: () => {
          done();
        }
      }
    });

    await finished;
    expect(geometry(animated)).toEqual(geometry(still));
  });

  it('exports an image', () => {
    const chart = histogram([{data: hundred, bins: 5, backgroundColor: 'rgb(0, 0, 255)'}]);
    expect(chart.toBase64Image()).toMatch(/^data:image\/png;base64,/u);
  });
});
