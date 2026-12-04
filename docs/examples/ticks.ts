// Ticks on the bin edges, instead of round numbers.
import type {ChartConfiguration} from 'chart.js';
import {binEdgeTicks} from 'chartjs-chart-histogram';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests',
        data: responseTimes,
        bins: [0, 100, 150, 200, 300, 500, 1000],
        stat: 'density'
      }
    ]
  },
  options: {
    scales: {
      // One tick on every bin edge.
      x: {afterBuildTicks: binEdgeTicks, title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
};

export default config;
