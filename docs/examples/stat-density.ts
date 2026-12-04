// Density on unequal bins: the bar areas sum to 1.
import type {ChartConfiguration} from 'chart.js';
import {classA} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Students', data: classA, bins: [0, 50, 60, 70, 80, 100], stat: 'density'}]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Score'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
};

export default config;
