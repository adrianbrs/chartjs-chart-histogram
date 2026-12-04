// A named rule: Freedman-Diaconis.
import type {ChartConfiguration} from 'chart.js';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      // A rule picks the bin count from the data: 'sqrt', 'sturges', 'rice',
      // 'scott', 'fd' (or 'freedman-diaconis'), 'doane', or 'auto' (the default).
      {label: "bins: 'fd'", data: heights, bins: 'fd'}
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
