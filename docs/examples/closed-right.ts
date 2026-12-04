// Right-closed bins: an edge value belongs to the bin below it.
import type {ChartConfiguration} from 'chart.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: "closed: 'right'",
        data: [1, 2, 2, 3, 3, 3, 4, 4, 5],
        bins: [1, 2, 3, 4, 5],
        // Bins are (1, 2], (2, 3], ...: a value on an edge goes to the bin on its left.
        closed: 'right'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Value'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
