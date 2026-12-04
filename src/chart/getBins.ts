import type {Chart} from 'chart.js';
import type {BinResult} from '../core/types.js';

/**
 * The bins of a histogram dataset from its latest update, or `undefined` if the dataset
 * is not a histogram or has not been drawn yet.
 * @param chart - the chart
 * @param datasetIndex - the dataset's index in `chart.data.datasets`
 */
export function getBins(chart: Chart, datasetIndex: number): BinResult | undefined {
  if (!chart.data.datasets[datasetIndex]) {
    return undefined;
  }
  const meta = chart.getDatasetMeta(datasetIndex);
  const {bins} = meta as {bins?: BinResult};
  return meta.type === 'histogram' ? bins : undefined;
}
