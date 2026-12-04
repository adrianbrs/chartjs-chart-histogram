/**
 * Names of the built-in rules that choose the number of bins.
 */
export type Rule = 'sqrt' | 'sturges' | 'rice' | 'scott' | 'fd' | 'doane' | 'auto';

/**
 * What a `bins` function receives.
 */
export interface BinCountContext {
  /** The valid values. */
  values: readonly number[];
  count: number;
  min: number;
  max: number;
}

/**
 * Binning options.
 *
 * Spike subset: a count, explicit edges, a function, or the `sqrt` rule (also the default).
 */
export interface BinOptions {
  bins?: number | 'sqrt' | readonly number[] | ((ctx: BinCountContext) => number);
}

/**
 * The result of binning one array of values.
 */
export interface BinResult {
  /** Bin edges in increasing order: one more than the number of bins, or none. */
  edges: number[];
  /** Number of values in each bin. */
  counts: number[];
  /** The value plotted for each bin. */
  values: number[];
  /** The common bin width, or `null` when widths differ or there are no bins. */
  width: number | null;
  /** How the bins were chosen. */
  rule: Rule | 'count' | 'width' | 'edges' | 'custom';
  /** Number of input entries that are in no bin. */
  dropped: number;
}
