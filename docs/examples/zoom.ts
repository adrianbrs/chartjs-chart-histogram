// Zoom with the mouse wheel and pan by dragging, with chartjs-plugin-zoom.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import zoomPlugin from 'chartjs-plugin-zoom';
import {responseTimes} from './data/index.js';

Chart.register(zoomPlugin);

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [{label: 'Requests', data: responseTimes, binWidth: 10, binStart: 0}]
  },
  options: {
    plugins: {
      zoom: {
        // Along the bin axis only: the counts keep their scale.
        zoom: {wheel: {enabled: true}, pinch: {enabled: true}, mode: 'x'},
        pan: {enabled: true, mode: 'x'},
        // Not past the first and last edges.
        limits: {x: {min: 'original', max: 'original'}}
      }
    },
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Requests'}}
    }
  }
};

export default config;
