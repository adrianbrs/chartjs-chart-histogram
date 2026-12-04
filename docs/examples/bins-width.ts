// A fixed width and a start: round edges a reader can check.
import type {ChartConfiguration} from 'chart.js';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'binWidth: 5, binStart: 140',
        data: heights,
        // Bins of 5 cm starting at 140: edges 140, 145, 150, ...
        binWidth: 5,
        binStart: 140
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
