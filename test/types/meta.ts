// The bins of a dataset, through `getBins` and through the dataset meta.
import type {Chart, ChartMeta} from 'chart.js';
import {getBins} from 'chartjs-chart-histogram';
import type {BinResult} from 'chartjs-chart-histogram';

declare const chart: Chart<'histogram'>;

export const fromHelper: number[] | undefined = getBins(chart, 0)?.edges;

// `Chart.getDatasetMeta()` returns the meta of every chart type, so it is narrowed first.
const meta = chart.getDatasetMeta(0) as ChartMeta<'histogram'>;
export const fromMeta: BinResult | undefined = meta.bins as BinResult | undefined;
