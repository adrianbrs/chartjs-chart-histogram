import type {Chart} from 'chart.js';

/**
 * Indices of the histogram datasets in `group`, in dataset order.
 *
 * Read from the raw chart data, so it does not depend on which controllers exist yet.
 */
export function groupMembers(chart: Chart, group: string): number[] {
  const chartType = (chart.config as {type?: string}).type;
  const members: number[] = [];
  chart.data.datasets.forEach((dataset, index) => {
    const {type = chartType, binGroup} = dataset as {type?: string; binGroup?: unknown};
    if (type === 'histogram' && binGroup === group) {
      members.push(index);
    }
  });
  return members;
}

/** The raw values of one dataset, as given. */
export function rawValues(chart: Chart, index: number): ArrayLike<number | null | undefined> {
  const data = chart.data.datasets[index]?.data as unknown;
  return Array.isArray(data) ? (data as (number | null | undefined)[]) : [];
}
