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

/** Decimal places of a tick step, such as 0.25 → 2, for rounding multiples of it. */
function decimalPlaces(step: number): number {
  const [mantissa, exponent] = step.toExponential().split('e');
  const digits = (mantissa.split('.')[1] ?? '').length;
  return Math.max(0, digits - Number(exponent));
}

/**
 * The default `afterBuildTicks` of a histogram's bin axis: ticks at round values inside
 * the axis range, such as 140, 150, …, 190 on an axis from 134.7 to 195.5.
 *
 * The bin axis has `bounds: 'data'`, so that it ends on the outer bin edges. With those
 * bounds, Chart.js counts its ticks from the first edge (134.7, 144.7, …) and adds the
 * last edge as a tick of its own, which can land on top of the tick before it. This keeps
 * Chart.js's step and replaces the ticks with its multiples inside the range.
 *
 * It leaves the ticks alone on a scale that is not linear, has other bounds, has a
 * `stepSize` or a `count`, or gets its ticks from the `binEdgeTicks` plugin, and when
 * fewer than two multiples of the step fall inside the range.
 * @param scale - the bin axis
 */
export function roundTicks(scale: Scale): void {
  const {options, ticks, chart} = scale;
  const tickOptions = (options as unknown as {ticks: {stepSize?: number; count?: number}}).ticks;
  const plugins = chart.options.plugins as {binEdgeTicks?: {scales?: unknown}} | undefined;
  const edgeScales = plugins?.binEdgeTicks?.scales;
  if (
    scale.type !== 'linear' ||
    (options as {bounds?: string}).bounds !== 'data' ||
    tickOptions.stepSize !== undefined ||
    tickOptions.count !== undefined ||
    (Array.isArray(edgeScales) && edgeScales.includes(scale.id)) ||
    ticks.length < 3
  ) {
    return;
  }
  // Chart.js's step, from its first two ticks in ascending order (on a reversed axis it
  // has already reversed them), without the float noise of 144.7 - 134.7.
  const [low, next] = ticks.map((tick) => tick.value).sort((a, b) => a - b);
  const step = Number((next - low).toPrecision(12));
  const {min, max} = scale;
  // The first and last multiples of the step in the range, by division: `max + step` can
  // overflow near Number.MAX_VALUE.
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  if (!(step > 0) || !Number.isFinite(first) || !Number.isFinite(last) || last - first > 1000) {
    return;
  }
  const places = decimalPlaces(step);
  const values: number[] = [];
  for (let k = first; k <= last; k++) {
    const value = places <= 20 ? Number((k * step).toFixed(places)) : k * step;
    if (Number.isFinite(value) && value >= min && value <= max) {
      values.push(value);
    }
  }
  if (values.length < 2) {
    return;
  }
  if ((options as {reverse?: boolean}).reverse) {
    values.reverse();
  }
  scale.ticks = values.map((value) => ({value}));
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
