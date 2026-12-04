// Shift-drag to select a range of bins; a plain drag zooms (chartjs-plugin-zoom), and a
// double click resets the zoom.
import type {ChartConfiguration, ScriptableContext} from 'chart.js';
import {HistogramSelection} from 'chartjs-chart-histogram';
import {responseTimes} from './data/index.js';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Requests',
        data: responseTimes,
        binWidth: 25,
        binStart: 0,
        backgroundColor: (context: ScriptableContext<'histogram'>) =>
          context.selected ? 'rgb(75, 192, 192)' : 'rgb(201, 203, 207)'
      }
    ]
  },
  plugins: [HistogramSelection],
  options: {
    plugins: {
      title: {display: true, text: 'Shift-drag to select, drag to zoom'},
      histogramSelection: {
        mode: 'range',
        modifierKey: 'shift',
        backgroundColor: 'rgba(75, 192, 192, 0.15)',
        onSelect(selection, chart) {
          const title = chart.options.plugins?.title;
          if (title) {
            title.text = selection
              ? `${String(selection.total)} requests from ${String(selection.start)} to ${String(selection.end)} ms`
              : 'Shift-drag to select, drag to zoom';
          }
        }
      },
      zoom: {zoom: {drag: {enabled: true}, mode: 'x'}}
    },
    onClick(event, _elements, chart) {
      if ((event.native as MouseEvent | null)?.detail === 2) {
        (chart as unknown as {resetZoom: () => void}).resetZoom();
      }
    },
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {title: {display: true, text: 'Requests'}}
    }
  }
};

export default config;
