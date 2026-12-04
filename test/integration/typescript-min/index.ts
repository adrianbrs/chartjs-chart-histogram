// Compiles against the published declarations, with skipLibCheck off.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {HistogramController, HistogramElement, getBins} from 'chartjs-chart-histogram';
import type {BinResult, HistogramDatasetOptions} from 'chartjs-chart-histogram';
import {computeBins} from 'chartjs-chart-histogram/core';

Chart.register(HistogramController, HistogramElement);

const options: Partial<HistogramDatasetOptions> = {bins: 'fd', stat: 'density'};

export const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {datasets: [{label: 'Values', data: [1, 2, 2, 3], ...options}]},
  options: {plugins: {tooltip: {callbacks: {label: (item) => String(item.parsed.count)}}}}
};

export const result: BinResult = computeBins([1, 2, 3]);

export function edgesOf(chart: Chart): number[] {
  return getBins(chart, 0)?.edges ?? [];
}
