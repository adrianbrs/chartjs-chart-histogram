// Colors by bin: heights of 180 cm and more stand out.
import type {ChartConfiguration} from 'chart.js';
import type {ScriptableContext} from 'chart.js';
import type {HistogramBin} from 'chartjs-chart-histogram';
import {heights} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Adults',
        data: heights,
        binWidth: 4,
        // In scriptable options, `raw` is the bin: x0, x1, count and index.
        backgroundColor(context: ScriptableContext<'histogram'>) {
          const bin = context.raw as HistogramBin | undefined;
          return bin && bin.x0 >= 180 ? 'rgb(255, 99, 132)' : 'rgb(201, 203, 207)';
        }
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
