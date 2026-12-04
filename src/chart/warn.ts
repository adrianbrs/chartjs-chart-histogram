import type {WarningCode} from '../core/types.js';

/**
 * Warning codes of the chart layer, besides those of the core.
 *
 * - `unequal-widths`: `stat: 'count'` on bins of different widths, where bar areas
 *   mislead and `stat: 'density'` is usually meant.
 * - `source-missing`: `source` names no other dataset (for a `histogramDensity` dataset, no
 *   histogram dataset); the histogram or the curve is empty.
 * - `group-options`: a member of a `binGroup` sets binning options of its own that differ
 *   from the first member's, which are used instead.
 * - `density-scale`: the source of a `histogramDensity` dataset is cumulative, or has bins of
 *   different widths with a `stat` other than `'density'`; no curve is drawn.
 */
export type ChartWarningCode =
  WarningCode | 'unequal-widths' | 'source-missing' | 'group-options' | 'density-scale';

/** The codes already shown, per chart. Weak, so a destroyed chart leaves nothing behind. */
const shown = new WeakMap<object, Set<string>>();

/**
 * Shows a warning in the console once per chart and code: a chart updates many times, and
 * the same bad option would otherwise warn on every update.
 * @param chart - the chart the warning belongs to
 * @param datasetIndex - the dataset that raised it
 */
export function warnOnce(
  chart: object,
  datasetIndex: number,
  code: ChartWarningCode,
  message: string
): void {
  let codes = shown.get(chart);
  if (!codes) {
    codes = new Set();
    shown.set(chart, codes);
  }
  if (codes.has(code)) {
    return;
  }
  codes.add(code);
  // eslint-disable-next-line no-console -- warnings are the plugin's only error channel
  console.warn(`chartjs-chart-histogram: dataset ${String(datasetIndex)}: ${message} (${code})`);
}
