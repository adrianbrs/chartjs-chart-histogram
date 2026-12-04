import type {Chart} from 'chart.js';
import {computeBins} from '../core/computeBins.js';
import {binsFromRecords} from '../core/prebinned.js';
import type {BinOptions, BinResult} from '../core/types.js';
import {groupMembers, ownBinningOptions, pooledInput, sameBinning} from './groups.js';
import type {HistogramOptions} from './types.js';
import {datasetInput} from './values.js';
import {warnOnce} from './warn.js';
import type {ChartWarningCode} from './warn.js';

/** The options of a histogram dataset, as the Chart.js resolver returns them. */
export type ResolvedOptions = Partial<HistogramOptions> & {parsing?: unknown};

/** The binning options of a dataset, for `computeBins`. */
function binning(options: ResolvedOptions): BinOptions {
  return {
    bins: options.bins,
    binWidth: options.binWidth,
    binStart: options.binStart,
    domain: options.domain,
    closed: options.closed,
    maxBins: options.maxBins
  };
}

/**
 * The bins of a histogram dataset: from pre-binned records, from the values of a group,
 * or from its own (or its source's) values. Warnings name the dataset and show once per
 * chart.
 *
 * The histogram controller calls it on every update; the density controller calls it for
 * its source, which Chart.js may not have updated yet.
 * @param chart - the chart
 * @param index - the histogram dataset's index
 * @param options - its resolved options
 */
export function datasetBins(chart: Chart, index: number, options: ResolvedOptions): BinResult {
  const warn = (code: ChartWarningCode, message: string) => {
    warnOnce(chart, index, code, message);
  };
  const shown = {stat: options.stat, cumulative: options.cumulative, onWarn: warn};
  const input = datasetInput(chart, index, options);
  const group: unknown = options.binGroup;
  if (input.kind === 'missing-source') {
    warn(
      'source-missing',
      `source ${JSON.stringify(options.source)} names no other dataset; the histogram is empty.`
    );
    return computeBins([], shown);
  }
  if (input.kind === 'records') {
    return binsFromRecords(input.records, shown);
  }
  if (group !== undefined && group !== null) {
    return groupBins(chart, index, options, input.values, input.weights, shown);
  }
  return computeBins(input.values as ArrayLike<number>, {
    ...binning(options),
    ...shown,
    weights: input.weights
  });
}

/**
 * Bins on the edges of a group: the values of all members are binned with the first
 * member's options, then this dataset's values are binned on those edges with its own
 * `stat` and `cumulative`. Every member computes the same edges, so the order in which
 * Chart.js updates them does not matter.
 */
function groupBins(
  chart: Chart,
  index: number,
  options: ResolvedOptions,
  values: readonly unknown[],
  weights: ArrayLike<unknown> | undefined,
  shown: Pick<BinOptions, 'stat' | 'cumulative' | 'onWarn'>
): BinResult {
  const group = options.binGroup;
  const members = groupMembers(chart, index, options, group);
  // This dataset is a member, so the group is never empty.
  const leader = members[0];
  // Only options this dataset sets itself can differ: those it leaves unset follow the
  // first member without a warning.
  const set = ownBinningOptions(chart.data.datasets[index]);
  if (leader.index !== index && !sameBinning(leader.options, options, set)) {
    warnOnce(
      chart,
      index,
      'group-options',
      `binning options differ from those of dataset ${String(leader.index)}, the first of bin group ${JSON.stringify(group)}; that dataset's options are used.`
    );
  }
  const leading = binning(leader.options as ResolvedOptions);
  const pool = pooledInput(chart, members);
  const shared = computeBins(pool.values as ArrayLike<number>, {
    ...leading,
    weights: pool.weights,
    onWarn: shown.onWarn
  });
  if (shared.edges.length < 2) {
    return computeBins(values as ArrayLike<number>, {...leading, ...shown, weights});
  }
  const own = computeBins(values as ArrayLike<number>, {
    bins: shared.edges,
    closed: leading.closed,
    ...shown,
    weights
  });
  // The edges are the group's: report how the group chose them.
  return {...own, width: shared.width, rule: shared.rule};
}
