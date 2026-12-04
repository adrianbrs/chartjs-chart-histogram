import type {
  AnimationOptions,
  BarControllerChartOptions,
  BarControllerDatasetOptions,
  BarHoverOptions,
  BarOptions,
  CartesianScaleTypeRegistry,
  Chart,
  ChartType,
  CommonHoverOptions,
  InteractionModeFunction,
  ScriptableAndArrayOptions,
  ScriptableContext
} from 'chart.js';
import type {BinOptions, BinResult} from '../core/types.js';

/**
 * One bin, as the controller hands it to Chart.js: `tooltipItem.parsed`, and `raw` in the
 * context of scriptable options.
 *
 * Chart.js reads `parsed[scale.axis]`, so `x` and `y` swap with `indexAxis`: for vertical
 * bars `x` is the bin midpoint and `y` the plotted value, for horizontal bars the other
 * way round. `x0` and `x1` are the bin edges in either orientation.
 */
export interface HistogramBin {
  x: number;
  y: number;
  /** Lower edge. */
  x0: number;
  /** Upper edge. */
  x1: number;
  /** Number of values in the bin. */
  count: number;
  /** Position of the bin, from 0. */
  index: number;
}

/** What `onBinsComputed` receives after each binning. */
export interface BinsComputedEvent extends BinResult {
  chart: Chart;
  datasetIndex: number;
}

/**
 * The binning options of a `histogram` dataset, besides the bar styling options.
 */
export interface HistogramOptions extends Omit<BinOptions, 'onWarn' | 'weights'> {
  /** Pixels between neighbouring bars. Default 0: bars touch. */
  gap: number;
  /** Called after every binning, with the result. */
  onBinsComputed: (event: BinsComputedEvent) => void;
  /**
   * Bin the values of another dataset instead of this one's `data`: a dataset index, or
   * the `id` of a dataset. The values are read from that dataset's raw `data` through this
   * dataset's `parsing.key`. A hidden dataset is still a source.
   */
  source: number | string;
  /**
   * Histogram datasets with the same `binGroup` share their bin edges, computed from the
   * values of all of them. The first dataset of the group sets `bins`, `binWidth`,
   * `binStart`, `domain`, `closed` and `maxBins`; `stat` and `cumulative` stay per dataset.
   */
  binGroup: string;
  /**
   * One weight per entry of `data` (or of the source's `data`), or with object data the
   * key to read the weight from, such as `'n'`. A bin then holds the sum of the weights
   * of its values.
   */
  weights: ArrayLike<unknown> | string;
}

/** A pre-binned record: one bin from `x0` to `x1` holding `y`. Read with `parsing: false`. */
export interface HistogramRecord {
  x0: number;
  x1: number;
  y: number;
}

/**
 * One entry of a histogram dataset's `data`: a raw value, an object or `[x, y]` pair read
 * through `parsing.key`, or with `parsing: false` a pre-binned record.
 */
export type HistogramDataPoint =
  | number
  | string
  | null
  | undefined
  | HistogramRecord
  | Record<string, unknown>
  | readonly [unknown, unknown];

/** The scriptable bar options, with a histogram's context instead of a bar chart's. */
type ScriptableBarOptions = ScriptableAndArrayOptions<BarOptions, ScriptableContext<'histogram'>> &
  ScriptableAndArrayOptions<CommonHoverOptions, ScriptableContext<'histogram'>> &
  AnimationOptions<'histogram'>;

/**
 * Options of a `histogram` dataset. `BarControllerDatasetOptions` types its scriptable
 * options with the bar chart's context, so they are replaced here. The category options
 * of a bar chart (`barPercentage`, `categoryPercentage`, `grouped`, `barThickness`,
 * `maxBarThickness`) have no effect on a histogram.
 */
export type HistogramDatasetOptions = Omit<
  BarControllerDatasetOptions,
  keyof ScriptableBarOptions
> &
  ScriptableBarOptions &
  HistogramOptions;

/** Options of the `binEdgeTicks` plugin, under `options.plugins.binEdgeTicks`. */
export interface BinEdgeTicksOptions {
  /** Ids of the scales whose ticks are the bin edges, such as `['x']`. */
  scales: string[];
}

declare module 'chart.js' {
  // Any dataset may carry an `id`, which a histogram's `source` can name.
  interface ControllerDatasetOptions {
    /** A name for the dataset, unique in its chart. */
    id?: string;
  }

  interface ChartTypeRegistry {
    histogram: {
      chartOptions: BarControllerChartOptions;
      datasetOptions: HistogramDatasetOptions;
      defaultDataPoint: HistogramDataPoint;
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

  interface InteractionModeMap {
    /** The bin under the pointer along the index axis, in each histogram dataset. */
    bin: InteractionModeFunction;
  }

  // The type parameter must match the declaration in chart.js for the interfaces to merge.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    binEdgeTicks: BinEdgeTicksOptions;
  }
}
