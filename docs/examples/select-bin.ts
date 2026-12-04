// Click a bar to select its bin; click it again, or outside the bars, to clear.
import type {ChartConfiguration, ScriptableContext} from 'chart.js';
import {getBins} from 'chartjs-chart-histogram';
import type {HistogramBin} from 'chartjs-chart-histogram';
import {heights} from './data/index.js';

let selected: number | null = null;

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Adults',
        data: heights,
        binWidth: 5,
        binStart: 140,
        backgroundColor: (context: ScriptableContext<'histogram'>) =>
          selected === null || (context.raw as HistogramBin | undefined)?.index === selected
            ? 'rgb(54, 162, 235)'
            : 'rgba(54, 162, 235, 0.25)'
      }
    ]
  },
  options: {
    // The histogram's 'bin' interaction mode finds the bin under the pointer.
    onClick(_event, elements, chart) {
      const index = elements.length > 0 ? elements[0].index : null;
      selected = index === selected ? null : index;
      const bins = getBins(chart, 0);
      const title = chart.options.plugins?.title;
      if (title) {
        title.text =
          selected === null || !bins
            ? 'Click a bar'
            : `${String(bins.edges[selected])} to ${String(bins.edges[selected + 1])} cm: ${String(bins.counts[selected])} adults`;
      }
      chart.update();
    },
    plugins: {title: {display: true, text: 'Click a bar'}},
    scales: {
      x: {title: {display: true, text: 'Height (cm)'}},
      y: {title: {display: true, text: 'Count'}}
    }
  }
};

export default config;
