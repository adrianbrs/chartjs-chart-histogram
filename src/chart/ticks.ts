import type {Chart, Plugin, Scale} from 'chart.js';
import type {BinResult} from '../core/types.js';
import {histogramMetas} from './meta.js';
import type {BinEdgeTicksOptions} from './types.js';

/**
 * Puts the ticks of a scale on the bin edges of the first visible histogram dataset that
 * uses the scale as its index axis. Edges outside the scale's range are left out. A scale
 * no histogram uses keeps its ticks.
 *
 * Use it as a scale's `afterBuildTicks` callback:
 *
 * ```js
 * options: {scales: {x: {afterBuildTicks: binEdgeTicks}}}
 * ```
 * @param scale - the scale whose ticks are replaced
 */
export function binEdgeTicks(scale: Scale): void {
  const meta = histogramMetas(scale.chart).find((candidate) => candidate.iScale === scale);
  if (meta) {
    scale.ticks = edgeTicks(meta.bins, scale.min, scale.max);
  }
}

function edgeTicks(bins: BinResult, min: number, max: number): {value: number}[] {
  return bins.edges.filter((edge) => edge >= min && edge <= max).map((value) => ({value}));
}

/**
 * The `binEdgeTicks` plugin: puts the ticks of the listed scales on the bin edges, as
 * `binEdgeTicks` does, without a callback on each scale.
 *
 * ```js
 * options: {plugins: {binEdgeTicks: {scales: ['x']}}}
 * ```
 *
 * The scale's own `afterBuildTicks` callback runs after the plugin, and can change the
 * ticks again.
 */
export const BinEdgeTicksPlugin: Plugin<'histogram', BinEdgeTicksOptions> = {
  id: 'binEdgeTicks',
  defaults: {scales: []},
  afterBuildTicks(_chart: Chart, args: {scale: Scale}, options: BinEdgeTicksOptions) {
    const {scales} = options;
    if (Array.isArray(scales) && scales.includes(args.scale.id)) {
      binEdgeTicks(args.scale);
    }
  }
};
