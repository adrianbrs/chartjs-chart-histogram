// Explicit, unequal edges, drawn as a density.
import type {ChartConfiguration} from 'chart.js';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests',
        data: responseTimes,
        // Explicit edges, of different widths.
        bins: [0, 100, 150, 200, 300, 500, 1000],
        // With unequal widths, density keeps each bar's area proportional to its count.
        stat: 'density',
        backgroundColor: 'rgba(153, 102, 255, 0.7)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
};

export default config;
