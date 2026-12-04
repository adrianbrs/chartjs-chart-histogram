// Chart configurations a user writes: must compile, except where marked.
import {Chart} from 'chart.js';
import type {ChartConfiguration} from 'chart.js';
import {HistogramController, HistogramElement} from 'chartjs-chart-histogram';

Chart.register(HistogramController, HistogramElement);

export const numbers: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {datasets: [{label: 'Heights', data: [1, 2, 2, 3, null], bins: 'fd'}]}
};

export const objects: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {datasets: [{data: [{height: 170}, {height: 182}], parsing: {key: 'height'}}]}
};

export const records: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        data: [
          {x0: 0, x1: 10, y: 4},
          {x0: 10, x1: 20, y: 7}
        ],
        parsing: false
      }
    ]
  }
};

export const mixed: ChartConfiguration<'histogram' | 'line'> = {
  type: 'histogram',
  data: {
    datasets: [
      {type: 'histogram', data: [1, 2, 3], stat: 'density'},
      {type: 'line', data: [{x: 1, y: 0.2}]}
    ]
  }
};

export const unknownOption: ChartConfiguration<'histogram'> = {
  type: 'histogram',
  data: {
    datasets: [
      {
        data: [1],
        // @ts-expect-error not an option of a histogram dataset
        binz: 3
      }
    ]
  }
};

export const chart = new Chart(document.createElement('canvas'), numbers);
