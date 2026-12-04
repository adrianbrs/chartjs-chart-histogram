// The bandwidth sets how smooth the estimate is: a rule, or a width in data units.
import type {ChartConfiguration} from 'chart.js';
import {waitingTimes} from './data/index.js';

const curve = (label: string, bandwidth: 'scott' | 'silverman' | number, color: string) => ({
  type: 'histogramDensity' as const,
  label,
  data: [],
  source: 'waiting',
  bandwidth,
  borderColor: color
});

const config: ChartConfiguration<'histogram' | 'histogramDensity'> = {
  type: 'histogram',
  data: {
    datasets: [
      curve('Bandwidth 1', 1, 'rgb(255, 99, 132)'),
      curve("Scott's rule", 'scott', 'rgb(75, 192, 192)'),
      curve('Bandwidth 8', 8, 'rgb(153, 102, 255)'),
      {
        id: 'waiting',
        label: 'Eruptions',
        data: waitingTimes,
        binWidth: 2.5,
        stat: 'density',
        backgroundColor: 'rgba(201, 203, 207, 0.5)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Waiting time (min)'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
};

export default config;
