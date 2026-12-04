// The normal curve with the sample's mean and standard deviation, over a density histogram.
import type {ChartConfiguration} from 'chart.js';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram' | 'histogramDensity'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        type: 'histogramDensity',
        label: 'Normal curve',
        data: [],
        source: 1,
        curve: 'normal',
        borderColor: 'rgb(255, 159, 64)'
      },
      {
        label: 'Adults',
        data: heights,
        binWidth: 4,
        binStart: 140,
        stat: 'density',
        backgroundColor: 'rgba(54, 162, 235, 0.5)',
        borderColor: 'rgb(54, 162, 235)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
};

export default config;
