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
 * Codes of the warnings that `computeBins` reports through `onWarn`.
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
  | 'invalid-prebinned';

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
