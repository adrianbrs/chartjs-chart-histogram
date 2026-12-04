// Rough timings of the chart layer. Each bound is five times the plan's target, so a gross
// regression fails while the noise of a shared runner does not. The timings are logged.
import {acquireChart} from 'chartjs-test-utils';
import {describe, expect, it} from 'vitest';
import {normal} from '../data/datasets.js';
import {bins, histogram} from './helpers.js';

/** The median time of `runs` calls of `fn`, in milliseconds, after one warm-up call. */
function median(runs: number, fn: () => void): number {
  fn();
  const times = Array.from({length: runs}, () => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  return times[runs >> 1];
}

describe('performance', () => {
  it('update("none") with 1e5 values and 50 bins: under 80 ms (target 16 ms)', () => {
    const chart = histogram([{data: normal(3, 1e5), bins: 50}]);
    const time = median(20, () => {
      chart.update('none');
    });

    console.log(`update, 1e5 values: ${time.toFixed(2)} ms`);
    expect(bins(chart).counts).toHaveLength(50);
    expect(time).toBeLessThan(80);
  });

  it('1,000 bins draw about as fast as a 1,000-bar bar chart', () => {
    const counts = Array.from({length: 1000}, (_, i) => 1 + (i % 17));
    const values = counts.flatMap((count, i) => Array.from({length: count}, () => i + 0.5));
    const canvas = {canvas: {width: 800, height: 400}};
    const bar = acquireChart(
      {
        type: 'bar',
        data: {labels: counts.map(String), datasets: [{data: counts}]},
        options: {animation: false}
      },
      canvas
    );
    const hist = histogram([{data: values, bins: 1000}], {}, canvas.canvas);

    const barTime = median(10, () => {
      bar.update('none');
    });
    const histTime = median(10, () => {
      hist.update('none');
    });

    console.log(`1,000 bars: bar ${barTime.toFixed(2)} ms, histogram ${histTime.toFixed(2)} ms`);
    expect(bins(hist).counts).toEqual(counts);
    // The histogram also bins ~9,000 values on every update.
    expect(histTime).toBeLessThan(Math.max(barTime, 1) * 5);
  });

  it('resize with 1e6 values (recorded)', () => {
    const chart = histogram([{data: normal(4, 1e6), bins: 'auto'}]);
    let width = 400;
    const time = median(5, () => {
      width = width === 400 ? 600 : 400;
      chart.resize(width, 300);
    });

    console.log(`resize, 1e6 values: ${time.toFixed(2)} ms`);
    expect(chart.width).toBe(width);
  });
});
