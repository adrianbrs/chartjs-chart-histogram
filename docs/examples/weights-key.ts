// Values and weights read from object data by key.
import type {ChartConfiguration} from 'chart.js';
import {orders} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Orders',
        // One entry per order value, with how many orders had it.
        data: orders,
        parsing: {key: 'value'},
        weights: 'orders',
        binWidth: 10,
        binStart: 0,
        backgroundColor: 'rgba(255, 159, 64, 0.7)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Order value (€)'}},
      y: {title: {display: true, text: 'Orders'}}
    }
  }
};

export default config;
