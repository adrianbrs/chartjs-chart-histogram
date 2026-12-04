// A cumulative distribution: the share of requests at or under each time.
import type {ChartConfiguration} from 'chart.js';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests at or under',
        data: responseTimes,
        binWidth: 25,
        binStart: 0,
        domain: [0, 600],
        stat: 'percent',
        // Each bar is the share of values up to its upper edge.
        cumulative: 'forward'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Requests (%)'}}
    }
  }
};

export default config;
