// Stacked bars on shared bins.
import type {ChartConfiguration} from 'chart.js';
import {classA, classB} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {label: 'Class A', data: classA, binGroup: 'scores', binWidth: 5, binStart: 30},
      {label: 'Class B', data: classB, binGroup: 'scores'}
    ]
  },
  options: {
    // Shared bins line up, so the bars of the two classes can stack.
    scales: {
      x: {stacked: true, title: {display: true, text: 'Score'}},
      y: {stacked: true, title: {display: true, text: 'Students'}}
    }
  }
};

export default config;
