import type {
  AnimationOptions,
  BarControllerChartOptions,
  BarControllerDatasetOptions,
  BarHoverOptions,
  BarOptions,
  CartesianScaleTypeRegistry,
  ChartType,
  CommonHoverOptions,
  ScriptableAndArrayOptions,
  ScriptableContext
} from 'chart.js';
import type {BinCountContext, BinResult} from '../core/types.js';

/**
 * One bin, as the controller stores it for Chart.js.
 *
 * Chart.js reads `parsed[scale.axis]`, so `x` and `y` swap with `indexAxis`: for
 * vertical bars `x` is the bin midpoint and `y` the plotted value, for horizontal
 * bars the other way round. `x0` and `x1` are the bin edges in either orientation.
 */
export interface HistogramBin {
  x: number;
  y: number;
  x0: number;
  x1: number;
  count: number;
  index: number;
}

/**
 * Options of a `histogram` dataset, besides the bar styling options.
 *
 * Spike subset.
 */
export interface HistogramOptions {
  /** A bin count, explicit edges, a function returning a count, or the `sqrt` rule. */
  bins: number | 'sqrt' | number[] | ((ctx: BinCountContext) => number);
  /** Datasets with the same group share one set of edges. */
  binGroup: string;
  /** Pixels between neighbouring bars. */
  gap: number;
}

/** The scriptable bar options, with a histogram's context instead of a bar chart's. */
type ScriptableBarOptions = ScriptableAndArrayOptions<BarOptions, ScriptableContext<'histogram'>> &
  ScriptableAndArrayOptions<CommonHoverOptions, ScriptableContext<'histogram'>> &
  AnimationOptions<'histogram'>;

/**
 * Options of a `histogram` dataset. `BarControllerDatasetOptions` types its scriptable
 * options with the bar chart's context, so they are replaced here.
 */
export type HistogramDatasetOptions = Omit<
  BarControllerDatasetOptions,
  keyof ScriptableBarOptions
> &
  ScriptableBarOptions &
  HistogramOptions;

declare module 'chart.js' {
  interface ChartTypeRegistry {
    histogram: {
      chartOptions: BarControllerChartOptions;
      datasetOptions: HistogramDatasetOptions;
      defaultDataPoint: number | null;
      metaExtensions: {bins: BinResult};
      parsedDataType: HistogramBin;
      scales: keyof CartesianScaleTypeRegistry;
    };
  }

  // `options.elements.histogram`: the bars of a histogram take their options from here,
  // not from `options.elements.bar`.
  interface ElementOptionsByType<TType extends ChartType> {
    histogram: ScriptableAndArrayOptions<BarOptions & BarHoverOptions, ScriptableContext<TType>>;
  }
}
