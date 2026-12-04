// Click a bar to select its bin, shift-click to add or remove bins, click outside the bars
// to clear.
import type {ChartConfiguration, ScriptableContext} from 'chart.js';
import {HistogramSelection} from 'chartjs-chart-histogram';
import {heights} from './data/index.js';

const color = (context: ScriptableContext<'histogram'>) =>
  context.selected ? 'rgb(255, 99, 132)' : 'rgba(54, 162, 235, 0.5)';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Adults',
        data: heights,
        binWidth: 5,
        binStart: 140,
        backgroundColor: color,
        hoverBackgroundColor: color
      }
    ]
  },
  // Only this chart selects bins. Chart.register(HistogramSelection) turns it on for all.
  plugins: [HistogramSelection],
  options: {
    plugins: {
      title: {display: true, text: 'Click a bar'},
      histogramSelection: {
        onSelect(selection, chart) {
          const title = chart.options.plugins?.title;
          if (title) {
            title.text = selection
              ? `${String(selection.start)} to ${String(selection.end)} cm: ${String(selection.total)} adults in ${String(selection.bins.length)} bins`
              : 'Click a bar';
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
