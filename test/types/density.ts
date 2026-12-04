// The density dataset type and computeDensity, as a user writes them.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {computeDensity, HistogramDensityController} from 'chartjs-chart-histogram';
import type {HistogramDensityDatasetOptions, DensityResult} from 'chartjs-chart-histogram';
import {computeDensity as coreDensity} from 'chartjs-chart-histogram/core';
import type {Bandwidth, DensityOptions} from 'chartjs-chart-histogram/core';

Chart.register(HistogramDensityController);

export const overHistogram: ChartConfiguration<'histogram' | 'histogramDensity'> = {
  type: 'histogram',
  data: {
    datasets: [
      {type: 'histogramDensity', data: [], source: 1, bandwidth: 'silverman', borderColor: 'red'},
      {type: 'histogramDensity', data: [], source: 'heights', curve: 'normal', points: 200},
      {type: 'histogram', id: 'heights', data: [1, 2, 3], stat: 'density'}
    ]
  }
};

export const wrongCurve: ChartConfiguration<'histogram' | 'histogramDensity'> = {
  type: 'histogram',
  data: {
    datasets: [
      // @ts-expect-error not a curve
      {type: 'histogramDensity', data: [], source: 0, curve: 'spline'}
    ]
  }
};

export const fixed: Bandwidth = 0.5;
export const options: Partial<HistogramDensityDatasetOptions> = {source: 0, kernel: 'gaussian'};
const densityOptions: DensityOptions = {bandwidth: 'scott', points: 64, domain: [0, 1]};
export const result: DensityResult = computeDensity([1, 2, 3], densityOptions);
export const x: number[] = coreDensity([1, 2], {weights: [1, 2]}).x;
export const h: number | null = result.bandwidth;

// @ts-expect-error the only kernel is 'gaussian'
computeDensity([1, 2], {kernel: 'epanechnikov'});
