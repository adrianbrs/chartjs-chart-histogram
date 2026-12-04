// Tooltip text from the bin: its edges and its count.
import type {ChartConfiguration} from 'chart.js';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Adults', data: heights, binWidth: 5, binStart: 140}]
  },
  options: {
    plugins: {
      tooltip: {
        callbacks: {
          // `parsed` is the bin: x0 and x1 are its edges, count its number of values.
          title: (items) => {
            const {x0, x1} = items[0].parsed;
            return `From ${String(x0)} cm to under ${String(x1)} cm`;
          },
          label: (item) => `${String(item.parsed.count)} adults`
        }
      }
    },
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
