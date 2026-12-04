// Empty bins keep their place on the axis; the pointer selects nothing there.
import type {ChartConfiguration} from 'chart.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Values', data: [1, 1.5, 2, 2.2, 7.5, 8, 8.1, 9], binWidth: 1, binStart: 0}]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Value'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
