// The count of each bin above its bar, with chartjs-plugin-datalabels.
import type {ChartConfiguration} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import type {Context} from 'chartjs-plugin-datalabels';
import {getBins} from 'chartjs-chart-histogram';
import {heights} from './data/index.js';

/** The plotted value of the bin a label belongs to. */
const binValue = (context: Context) =>
  getBins(context.chart, context.datasetIndex)?.values[context.dataIndex] ?? 0;

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Adults', data: heights, binWidth: 4, binStart: 140}]
  },
  // Only this chart gets labels.
  plugins: [ChartDataLabels],
  options: {
    plugins: {
      datalabels: {
        // `dataset.data` holds the raw values, so read the bins instead.
        formatter: (_value, context) => binValue(context),
        // Empty bins have no bar, so no label either.
        display: (context) => binValue(context) > 0,
        anchor: 'end',
        align: 'end'
      }
    },
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      // Room above the tallest bar for its label.
      y: {grace: '10%', title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
