// What callbacks receive.
import type {ChartConfiguration} from 'chart.js';
import type {BinsComputedEvent} from 'chartjs-chart-histogram';
import 'chartjs-chart-histogram';

export const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        data: [1, 2, 3],
        onBinsComputed(event: BinsComputedEvent) {
          const {chart, datasetIndex, edges, counts, values, width, rule, dropped} = event;
          console.log(chart.id, datasetIndex, edges[0], counts[0], values[0], width, rule, dropped);
        }
      }
    ]
  },
  options: {
    plugins: {
      tooltip: {
        callbacks: {
          label(item) {
            const {x0, x1, count, index} = item.parsed;
            // @ts-expect-error a bin has no such field
            console.log(item.parsed.median);
            return `${String(x0)} to ${String(x1)}: ${String(count)} (bin ${String(index)})`;
          }
        }
      }
    }
  }
};
