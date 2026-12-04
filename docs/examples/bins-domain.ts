// A domain: bin only the values in a range.
import type {ChartConfiguration} from 'chart.js';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests under 400 ms',
        data: responseTimes,
        // Only values in [0, 400] are binned; the rest count as dropped.
        domain: [0, 400],
        bins: 20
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
