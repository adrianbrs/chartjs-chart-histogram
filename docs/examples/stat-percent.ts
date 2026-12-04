// Percentages: each bar is its share of all values.
import type {ChartConfiguration} from 'chart.js';
import {classA} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Students', data: classA, binWidth: 5, binStart: 30, stat: 'percent'}]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Score'}},
      y: {title: {display: true, text: 'Share of students (%)'}}
    }
  }
};

export default config;
