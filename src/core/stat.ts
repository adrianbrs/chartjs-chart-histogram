import type {Cumulative, Stat} from './types.js';

/**
 * Turns counts into the plotted values.
 *
 * `N` is the sum of the counts. `relative` is `c / N`, `percent` is `100 * c / N`, and
 * `density` is `c / (N * width)` with each bin's own width. With `cumulative`, the running
 * count is converted instead, so the total ends exactly at `N`, 1 or 100; for `density`
 * the running relative frequency is used, which ends at 1. All values are 0 when `N` is 0.
 * @param counts - the count per bin
 * @param edges - the bin edges, one more than the counts
 * @param stat - the statistic
 * @param cumulative - the running-total direction, or `false`
 */
export function applyStat(
  counts: readonly number[],
  edges: readonly number[],
  stat: Stat,
  cumulative: Cumulative
): number[] {
  const n = counts.length;
  let total = 0;
  for (const count of counts) {
    total += count;
  }
  const values = new Array<number>(n).fill(0);
  if (total === 0) {
    return values;
  }
  if (cumulative) {
    let running = 0;
    for (let k = 0; k < n; k++) {
      const i = cumulative === 'forward' ? k : n - 1 - k;
      running += counts[i];
      values[i] = running;
    }
    if (stat === 'count') {
      return values;
    }
    // Divided by the running total's own end, not by `total`: with fractional counts
    // (weights) the two can differ in the last bit. The last bin is set exactly, so the
    // total ends at 1 or 100 whatever the rounding.
    const end = running;
    for (let i = 0; i < n; i++) {
      values[i] = stat === 'percent' ? (100 * values[i]) / end : values[i] / end;
    }
    values[cumulative === 'forward' ? n - 1 : 0] = stat === 'percent' ? 100 : 1;
    return values;
  }
  for (let i = 0; i < n; i++) {
    const count = counts[i];
    switch (stat) {
      case 'count':
        values[i] = count;
        break;
      case 'relative':
        values[i] = count / total;
        break;
      case 'percent':
        values[i] = (100 * count) / total;
        break;
      case 'density': {
        // Share first: `total * width` can overflow when the width is near the largest double.
        const share = count / total;
        const width = edges[i + 1] - edges[i];
        // A bin wider than the largest double, such as [-1e300, 1.79e308]: halve the share
        // and both edges, so the width stays finite and the density does not become 0.
        values[i] = Number.isFinite(width)
          ? share / width
          : share / 2 / (edges[i + 1] / 2 - edges[i] / 2);
        break;
      }
    }
  }
  return values;
}
