// Response times on a logarithmic axis, with edges that are equal steps on that axis.
import type {ChartConfiguration} from 'chart.js';
import {responseTimes} from './data/index.js';

// Four bins per power of ten, from 10 ms to 10 s.
const edges = Array.from({length: 13}, (_, i) => Number((10 * 10 ** (i / 4)).toPrecision(3)));

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Requests', data: responseTimes, bins: edges}]
  },
  options: {
    scales: {
      x: {type: 'logarithmic', title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Requests'}}
    }
  }
};

export default config;
