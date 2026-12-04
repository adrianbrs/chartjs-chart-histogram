// Two clusters: narrow bins show both peaks.
import type {ChartConfiguration} from 'chart.js';
import {waitingTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Eruptions',
        data: waitingTimes,
        binWidth: 2.5,
        backgroundColor: 'rgba(75, 192, 192, 0.7)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Minutes since the previous eruption'}},
      y: {title: {display: true, text: 'Eruptions'}}
    }
  }
};

export default config;
