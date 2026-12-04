// The selection plugin and the `selected` context flag, as a user writes them.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {HistogramSelection} from 'chartjs-chart-histogram';
import type {BinSelection, HistogramSelectionOptions} from 'chartjs-chart-histogram';

Chart.register(HistogramSelection);

export const config: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        data: [1, 2, 3],
        backgroundColor: (context) => (context.selected === true ? 'red' : 'blue')
      }
    ]
  },
  options: {
    plugins: {
      histogramSelection: {
        mode: 'range',
        modifierKey: 'shift',
        onSelect(selection: BinSelection | null, chart: Chart) {
          if (selection) {
            const {datasetIndex, start, end, bins, total} = selection;
            console.log(datasetIndex, start, end, bins.length, total, chart.id);
          }
        }
      }
    }
  }
};

export const off: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {datasets: [{data: [1]}]},
  options: {plugins: {histogramSelection: false}}
};

export const wrongMode: Partial<HistogramSelectionOptions> = {
  // @ts-expect-error not a mode
  mode: 'lasso'
};
