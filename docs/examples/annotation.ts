// Lines and a band with chartjs-plugin-annotation, placed in data values.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';
import {heights, mean, sd} from './data/index.js';

// Registered once, before the first chart is created: the plugin sets up defaults and
// keeps state for each chart from its creation.
Chart.register(annotationPlugin);

const m = mean(heights);
const s = sd(heights);

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Adults', data: heights, binWidth: 4, binStart: 140}]
  },
  options: {
    plugins: {
      annotation: {
        annotations: {
          // One standard deviation either side of the mean.
          band: {
            type: 'box',
            xMin: m - s,
            xMax: m + s,
            backgroundColor: 'rgba(255, 159, 64, 0.15)',
            borderWidth: 0
          },
          mean: {
            type: 'line',
            scaleID: 'x',
            value: m,
            borderColor: 'rgb(255, 99, 132)',
            borderWidth: 2,
            label: {display: true, content: `Mean ${m.toFixed(1)} cm`, position: 'start'}
          }
        }
      }
    },
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
