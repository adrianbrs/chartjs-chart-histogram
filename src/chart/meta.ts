import type {Chart, Scale} from 'chart.js';
import type {BinResult} from '../core/types.js';

/** The parts of a histogram dataset's meta that the plugin reads from outside the controller. */
export interface HistogramMetaView {
  index: number;
  iScale: Scale;
  bins: BinResult;
}

/**
 * The visible histogram datasets of a chart, in drawing order, once each has been binned.
 * Matched by type, not by class, so this module does not depend on the controller.
 */
export function histogramMetas(chart: Chart): HistogramMetaView[] {
  return chart
    .getSortedVisibleDatasetMetas()
    .filter((meta) => meta.type === 'histogram' && hasBins(meta))
    .map((meta) => meta as unknown as HistogramMetaView);
}

function hasBins(meta: object): boolean {
  const {bins} = meta as {bins?: unknown};
  return typeof bins === 'object' && bins !== null;
}

/**
 * The bin that holds `value`, or -1 if `value` is outside the edges. Interior edges
 * belong to the bin on their right; the last edge belongs to the last bin.
 */
export function binIndexOf(edges: readonly number[], value: number): number {
  const last = edges.length - 1;
  if (last < 1 || !(value >= edges[0] && value <= edges[last])) {
    return -1;
  }
  let lo = 0;
  let hi = last - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (edges[mid] <= value) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo;
}
