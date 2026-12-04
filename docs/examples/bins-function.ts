// A bin count computed by your own function.
import type {ChartConfiguration} from 'chart.js';
import type {BinCountContext} from 'chartjs-chart-histogram';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'One bin per 25 values, at most 30',
        data: heights,
        // A function gets the values and their extent and returns a count.
        bins: (context: BinCountContext) => Math.min(30, Math.ceil(context.count / 25))
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
