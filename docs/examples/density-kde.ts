// A kernel density estimate over a count histogram, scaled to the bars.
import type {ChartConfiguration} from 'chart.js';
import {waitingTimes} from './data/index.js';

const config: ChartConfiguration<'histogram' | 'histogramDensity'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        // Chart.js draws the first dataset on top: the curve comes before the bars.
        type: 'histogramDensity',
        label: 'Density estimate',
        data: [],
        source: 'waiting',
        borderColor: 'rgb(255, 99, 132)'
      },
      {
        id: 'waiting',
        label: 'Eruptions',
        data: waitingTimes,
        binWidth: 2.5,
        // A dataset with colors turns off Chart.js's Colors plugin: give the bars theirs.
        backgroundColor: 'rgba(54, 162, 235, 0.5)',
        borderColor: 'rgb(54, 162, 235)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Waiting time (min)'}},
      y: {title: {display: true, text: 'Eruptions'}}
    }
  }
};

export default config;
