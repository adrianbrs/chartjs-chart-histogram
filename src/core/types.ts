/**
 * The built-in rules that choose the number of bins, by their short names. They follow
 * numpy's `histogram_bin_edges` estimators of the same names. `BinResult.rule` reports
 * these names.
 */
export type RuleName = 'sqrt' | 'sturges' | 'rice' | 'scott' | 'fd' | 'doane' | 'auto';

/**
 * A rule name as `bins` accepts it: a short name, or `'freedman-diaconis'` for `fd` and
 * `'square-root'` for `sqrt`, the names Highcharts and many guides use.
 */
export type Rule = RuleName | 'freedman-diaconis' | 'square-root';

/**
 * The value plotted for each bin: the count, the share of all counted values, the share
 * in percent, or the density (share divided by the bin's width).
 */
export type Stat = 'count' | 'relative' | 'percent' | 'density';

/**
 * Which side of each bin is inclusive. The outermost bin always includes its outer edge.
 */
export type Closed = 'left' | 'right';

/**
 * A running total across bins, from the first bin or from the last.
 */
export type Cumulative = false | 'forward' | 'reverse';

/**
 * Codes of the warnings that `computeBins` and `computeDensity` report through `onWarn`.
 */
export type WarningCode =
  | 'invalid-bins'
  | 'invalid-bin-width'
  | 'invalid-edges'
  | 'duplicate-edges'
  | 'callback-failed'
  | 'max-bins'
  | 'domain-swapped'
  | 'precision'
  | 'invalid-option'
  | 'invalid-weights'
  | 'invalid-prebinned'
  | 'density-degenerate';

/**
 * What a `bins` function receives.
 */
export interface BinCountContext {
  /** The valid values inside the bounds. Do not change them. */
  values: Float64Array;
  /** Number of valid values. */
  count: number;
  /** Smallest valid value. */
  min: number;
  /** Largest valid value. */
  max: number;
}

/**
 * Options of `computeBins`.
 */
export interface BinOptions {
  /**
   * A bin count, a rule name, a function that returns a bin count, or the bin edges.
   * Edges win over every other option. Default `'auto'`.
   */
  bins?: number | Rule | readonly number[] | ((context: BinCountContext) => number);
  /** A fixed bin width. It wins over a count, a rule or a function in `bins`. */
  binWidth?: number;
  /** Where the first bin starts. Values below it are dropped. Default: the data minimum. */
  binStart?: number;
  /** The range to bin over, `[min, max]`. Values outside it are dropped. */
  domain?: readonly [number, number];
  /** Which side of each bin is inclusive. Default `'left'`. */
  closed?: Closed;
  /** The largest number of bins. Default 1000. */
  maxBins?: number;
  /** The value computed for each bin. Default `'count'`. */
  stat?: Stat;
  /** A running total across bins. Default `false`. */
  cumulative?: Cumulative;
  /**
   * One weight per value, by index. A bin then holds the sum of the weights of its values
   * instead of their number. A value counts only when its weight is a finite number of 0
   * or more; otherwise it is dropped. Rules and a `bins` function see the values without
   * their weights.
   */
  weights?: ArrayLike<unknown>;
  /**
   * Called once for each problem found in the options or the data. Without it, warnings go
   * to `console.warn`.
   */
  onWarn?: (code: WarningCode, message: string) => void;
}

/**
 * The result of binning one array of values.
 */
export interface BinResult {
  /** Bin edges in increasing order: one more than the number of bins, or none. */
  edges: number[];
  /** Number of values in each bin, or the sum of their weights. */
  counts: number[];
  /** The value plotted for each bin, after `stat` and `cumulative`. */
  values: number[];
  /** The common bin width, or `null` when widths differ or there are no bins. */
  width: number | null;
  /** How the bins were chosen. */
  rule: RuleName | 'count' | 'width' | 'edges' | 'custom' | 'records';
  /**
   * Number of input entries that are in no bin: invalid, outside the bounds, or with an
   * invalid weight. For pre-binned records, the number of records left out.
   */
  dropped: number;
}

/**
 * The curve `computeDensity` draws: a kernel density estimate, or the normal distribution
 * with the data's mean and standard deviation.
 */
export type DensityCurve = 'kde' | 'normal';

/** The kernel of a density estimate. */
export type Kernel = 'gaussian';

/**
 * The bandwidth of a density estimate: a rule that picks it from the data, as
 * `scipy.stats.gaussian_kde` does, or a fixed bandwidth in data units.
 */
export type Bandwidth = 'scott' | 'silverman' | number;

/**
 * Options of `computeDensity`.
 */
export interface DensityOptions {
  /** A kernel density estimate, or a normal curve. Default `'kde'`. */
  curve?: DensityCurve;
  /** The kernel of the estimate. Default and only value `'gaussian'`. */
  kernel?: Kernel;
  /**
   * The kernel's standard deviation, in data units, or the rule that picks it. Default
   * `'scott'`. Ignored by the normal curve.
   */
  bandwidth?: Bandwidth;
  /** Number of points on the curve, at least 2. Default 512. */
  points?: number;
  /**
   * The range of the curve, `[min, max]`. Values outside it are dropped. Default: from 3
   * bandwidths (for the normal curve, 3 standard deviations) below the smallest value to
   * as far above the largest.
   */
  domain?: readonly [number, number];
  /**
   * One weight per value, by index, read as `computeBins` reads them. A value with a
   * missing, non-finite or negative weight is dropped.
   */
  weights?: ArrayLike<unknown>;
  /**
   * Called once for each problem found in the options or the data. Without it, warnings go
   * to `console.warn`.
   */
  onWarn?: (code: WarningCode, message: string) => void;
}

/**
 * A density curve: `points` evenly spaced positions and the density at each. Over the
 * whole number line the density integrates to 1.
 */
export interface DensityResult {
  /** Positions, in increasing order. Empty when there is no curve. */
  x: number[];
  /** The density at each position. */
  y: number[];
  /** The kernel's standard deviation, in data units; `null` for a normal curve or none. */
  bandwidth: number | null;
}
