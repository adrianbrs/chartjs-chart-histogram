import type {Chart} from 'chart.js';

/** The dataset a histogram reads its values from. */
export interface ResolvedSource {
  index: number;
  data: unknown;
}

/**
 * Finds the dataset named by a histogram's `source` option: a number is a dataset index,
 * a string matches a dataset's `id`. A hidden dataset is still a source.
 * @param chart - the chart
 * @param self - the index of the histogram dataset, which cannot be its own source
 * @param source - the option's value
 * @returns the dataset, or `null` when none matches or the dataset names itself
 */
export function resolveSource(chart: Chart, self: number, source: unknown): ResolvedSource | null {
  const datasets = chart.data.datasets;
  let index = -1;
  if (typeof source === 'number') {
    index = Number.isInteger(source) && source >= 0 && source < datasets.length ? source : -1;
  } else if (typeof source === 'string') {
    index = datasets.findIndex((dataset) => dataset.id === source);
  }
  if (index < 0 || index === self) {
    return null;
  }
  return {index, data: datasets[index].data};
}
