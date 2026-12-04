import type {
  AnimationOptions,
  BarControllerChartOptions,
  BarControllerDatasetOptions,
  BarHoverOptions,
  BarOptions,
  CartesianParsedData,
  CartesianScaleTypeRegistry,
  Chart,
  Color,
  ChartType,
  CommonHoverOptions,
  InteractionModeFunction,
  LineControllerChartOptions,
  LineControllerDatasetOptions,
  ScriptableAndArrayOptions,
  ScriptableContext
} from 'chart.js';
import type {Bandwidth, BinOptions, BinResult, DensityCurve, Kernel} from '../core/types.js';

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

/**
 * The options of a `histogramDensity` dataset, besides the line styling options.
 */
export interface HistogramDensityControllerOptions {
  /**
   * The histogram dataset to draw the curve of: a dataset index, or the `id` of a dataset.
   * The curve uses that histogram's values, weights and bin range, and is scaled to its
   * `stat`.
   */
  source: number | string;
  /** A kernel density estimate, or the normal curve of the values. Default `'kde'`. */
  curve: DensityCurve;
  /** The kernel of the estimate. Default and only value `'gaussian'`. */
  kernel: Kernel;
  /** `'scott'`, `'silverman'` or a bandwidth in data units. Default `'scott'`. */
  bandwidth: Bandwidth;
  /** Number of points on the curve. Default 512. */
  points: number;
}

/**
 * Options of a `histogramDensity` dataset: the line options of Chart.js, and the curve's own.
 * Points are hidden by default (`pointRadius: 0`).
 */
export type HistogramDensityDatasetOptions = LineControllerDatasetOptions &
  HistogramDensityControllerOptions;

/** Options of the `binEdgeTicks` plugin, under `options.plugins.binEdgeTicks`. */
export interface BinEdgeTicksOptions {
  /** Ids of the scales whose ticks are the bin edges, such as `['x']`. */
  scales: string[];
}

/** The bins selected by the `histogramSelection` plugin. */
export interface BinSelection {
  /** The histogram dataset the bins belong to. */
  datasetIndex: number;
  /** The lower edge of the first selected bin. */
  start: number;
  /** The upper edge of the last selected bin. */
  end: number;
  /** The selected bin indices, in increasing order. */
  bins: number[];
  /** The summed count (or weight) of the selected bins. */
  total: number;
}

/** Options of the `histogramSelection` plugin, under `options.plugins.histogramSelection`. */
export interface HistogramSelectionOptions {
  /**
   * `'bin'`: a click selects a bin, shift-click adds or removes one. `'range'`: a drag
   * along the index axis selects the bins it covers. Default `'bin'`.
   */
  mode: 'bin' | 'range';
  /**
   * In `'range'` mode, the key that must be held to drag a selection, so that plain drags
   * stay free for another plugin. Default `null`: every drag selects.
   */
  modifierKey: 'shift' | 'ctrl' | 'alt' | 'meta' | null;
  /** The colour of the band behind the selected bins in `'range'` mode. */
  backgroundColor: Color;
  /** Called after each change of the selection, with `null` when it is cleared. */
  onSelect: ((selection: BinSelection | null, chart: Chart) => void) | null;
}

declare module 'chart.js' {
  // The type parameter must match the declaration in chart.js for the interfaces to merge.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ScriptableContext<TType extends ChartType> {
    /**
     * Whether the bar's bin is selected, in a histogram with the `histogramSelection`
     * plugin. `undefined` in other charts.
     */
    selected?: boolean;
  }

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
    histogramDensity: {
      chartOptions: LineControllerChartOptions;
      datasetOptions: HistogramDensityDatasetOptions;
      // The curve is computed; the dataset's own `data` is ignored and may be empty.
      defaultDataPoint: never;
      metaExtensions: object;
      parsedDataType: CartesianParsedData;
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
    histogramSelection: Partial<HistogramSelectionOptions> | false;
  }
}
