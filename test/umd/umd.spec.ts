import type {Chart as ChartType} from 'chart.js';
import {beforeAll, describe, expect, it} from 'vitest';

interface UmdGlobals {
  Chart: typeof ChartType;
  ChartHistogram: {
    getBins: (chart: ChartType, index: number) => {counts: number[]} | undefined;
    HistogramSelection: {id: string};
  };
}

function load(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => {
      resolve();
    };
    script.onerror = () => {
      reject(new Error(`could not load ${src}`));
    };
    document.head.append(script);
  });
}

const globals = window as unknown as UmdGlobals;

describe('UMD bundle', () => {
  beforeAll(async () => {
    await load('/node_modules/chart.js/dist/chart.umd.min.js');
    await load('/dist/chartjs-chart-histogram.umd.min.js');
  });

  it('registers the chart type on the global Chart when loaded', () => {
    expect(globals.Chart.registry.getController('histogram')).toBeDefined();
    expect(globals.Chart.registry.getElement('histogram')).toBeDefined();
    expect(globals.Chart.registry.getController('histogramDensity')).toBeDefined();
  });

  it('exposes the selection plugin without registering it', () => {
    expect(globals.ChartHistogram.HistogramSelection.id).toBe('histogramSelection');
    expect(globals.Chart.registry.plugins.get('histogramSelection')).toBeUndefined();
  });

  it('renders a histogram', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 200;
    document.body.append(canvas);
    const chart = new globals.Chart(canvas, {
      type: 'histogram',
      data: {datasets: [{data: [1, 2, 2, 3, 3, 3, 4, 4, 5], bins: 4}]},
      options: {animation: false, responsive: false}
    });

    expect(globals.ChartHistogram.getBins(chart, 0)?.counts).toEqual([1, 2, 3, 3]);
    expect(chart.getDatasetMeta(0).data).toHaveLength(4);
    chart.data.datasets.push({type: 'histogramDensity', data: [], source: 0, points: 64} as never);
    chart.update();
    expect(chart.getDatasetMeta(1).data).toHaveLength(64);
    chart.destroy();
    canvas.remove();
  });
});
