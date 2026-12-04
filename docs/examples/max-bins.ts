// A width of 1 ms would need over a thousand bins here; maxBins caps them at 60.
import type {ChartConfiguration} from 'chart.js';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests',
        data: responseTimes,
        binWidth: 1,
        // 60 equal bins instead, with the warning `max-bins` in the console.
        maxBins: 60
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Requests'}}
    }
  }
};

export default config;
