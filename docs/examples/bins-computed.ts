// onBinsComputed reports the bins after each binning; here the subtitle shows them.
import type {ChartConfiguration} from 'chart.js';
import type {BinsComputedEvent} from 'chartjs-chart-histogram';
import {waitingTimes} from './data/index.js';

let summary = '';

const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Eruptions',
        data: waitingTimes,
        bins: 'fd',
        // Called on every update that bins the data, before the chart is drawn.
        onBinsComputed({counts, width, rule, dropped}: BinsComputedEvent) {
          const total = counts.reduce((sum, count) => sum + count, 0);
          summary = `${String(counts.length)} bins of ${width?.toFixed(2) ?? 'mixed'} min (rule ${String(rule)}), ${String(total)} values, ${String(dropped)} left out`;
        }
      }
    ]
  },
  options: {
    plugins: {
      // A function, read when the subtitle is laid out, after the bins are computed.
      // Chart.js resolves it like any scriptable option, though its types expect a string.
      subtitle: {display: true, text: (() => summary) as unknown as string}
    },
    scales: {
      x: {title: {display: true, text: 'Minutes between eruptions'}},
      y: {title: {display: true, text: 'Eruptions'}}
    }
  }
};

export default config;
