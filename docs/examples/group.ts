// Two releases compared on the same bins.
import type {ChartConfiguration} from 'chart.js';
import {releaseNew, releaseOld} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Release 1.4',
        data: releaseOld,
        // Datasets with the same binGroup share their edges. The first one sets
        // the binning options for the group.
        binGroup: 'releases',
        bins: 'fd',
        stat: 'percent',
        backgroundColor: 'rgba(201, 203, 207, 0.7)'
      },
      {
        label: 'Release 1.5',
        data: releaseNew,
        binGroup: 'releases',
        stat: 'percent',
        backgroundColor: 'rgba(54, 162, 235, 0.6)'
      }
    ]
  },
  options: {
    scales: {
      x: {title: {display: true, text: 'Page load time (ms)'}},
      y: {title: {display: true, text: 'Page loads (%)'}}
    }
  }
};

export default config;
