// Relative frequencies: the bars sum to 1.
import type {ChartConfiguration} from 'chart.js';
import {classA} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Students', data: classA, binWidth: 5, binStart: 30, stat: 'relative'}]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Score'}},
      y: {title: {display: true, text: 'Fraction of students'}}
    }
  }
};

export default config;
