// Fill, border and corners: the usual bar options.
import type {ChartConfiguration} from 'chart.js';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Adults',
        data: heights,
        binWidth: 4,
        // Every bar option of Chart.js works.
        backgroundColor: 'rgba(54, 162, 235, 0.35)',
        borderColor: 'rgb(54, 162, 235)',
        borderWidth: 2,
        borderRadius: 3,
        hoverBackgroundColor: 'rgba(54, 162, 235, 0.7)'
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
