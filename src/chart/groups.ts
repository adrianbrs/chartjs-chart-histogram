import type {Chart} from 'chart.js';
import {resolveDatasetOptions} from './internals.js';
import {datasetInput} from './values.js';
import type {InputOptions} from './values.js';

/** The options that the first member of a bin group sets for the whole group. */
export const GROUP_OPTIONS = [
  'bins',
  'binWidth',
  'binStart',
  'domain',
  'closed',
  'maxBins'
] as const;

/** The resolved options of a histogram dataset, as far as groups read them. */
export type MemberOptions = InputOptions & {binGroup?: unknown} & Partial<
    Record<(typeof GROUP_OPTIONS)[number], unknown>
  >;

/** One dataset of a bin group. */
export interface GroupMember {
  index: number;
  options: MemberOptions;
}

/**
 * The members of a bin group, in index order: every `histogram` dataset whose `binGroup`
 * equals `group`, hidden ones included, so that hiding one does not move the others'
 * bars. Each member's options are resolved fresh, not read from its controller, which may
 * not have been updated yet.
 * @param chart - the chart
 * @param self - the index of the dataset asking, whose options are already resolved
 * @param selfOptions - its options
 * @param group - the group's name
 */
export function groupMembers(
  chart: Chart,
  self: number,
  selfOptions: MemberOptions,
  group: unknown
): GroupMember[] {
  const chartType = (chart.config as {type?: string}).type;
  const members: GroupMember[] = [];
  chart.data.datasets.forEach((dataset, index) => {
    const type = dataset.type ?? chartType;
    if (type !== 'histogram') {
      return;
    }
    const options =
      index === self ? selfOptions : (resolveDatasetOptions(chart, index, type) as MemberOptions);
    if (options.binGroup === group) {
      members.push({index, options});
    }
  });
  return members;
}

/**
 * The values of all members, in index order, and their weights. When any member has
 * weights, a member without them weighs each value 1. Members whose input is pre-binned
 * or whose source is missing add nothing.
 */
export function pooledInput(
  chart: Chart,
  members: readonly GroupMember[]
): {values: unknown[]; weights: unknown[] | undefined} {
  const values: unknown[] = [];
  const weights: unknown[] = [];
  let weighted = false;
  for (const member of members) {
    const input = datasetInput(chart, member.index, member.options);
    if (input.kind !== 'values') {
      continue;
    }
    // As in the core, weights that are not array-like are ignored.
    const own = arrayLike(input.weights) ? input.weights : undefined;
    weighted ||= own !== undefined;
    for (let i = 0; i < input.values.length; i++) {
      values.push(input.values[i]);
      weights.push(own === undefined ? 1 : own[i]);
    }
  }
  return {values, weights: weighted ? weights : undefined};
}

function arrayLike(value: unknown): value is ArrayLike<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as {length?: unknown}).length === 'number'
  );
}

/**
 * Whether two members' binning options are the same. Arrays compare by their entries;
 * everything else, functions included, by identity.
 * @param names - the options to compare; all binning options by default
 */
export function sameBinning(
  a: MemberOptions,
  b: MemberOptions,
  names: readonly (typeof GROUP_OPTIONS)[number][] = GROUP_OPTIONS
): boolean {
  return names.every((name) => same(a[name], b[name]));
}

/** The binning options a dataset sets itself, rather than inheriting. */
export function ownBinningOptions(dataset: object): (typeof GROUP_OPTIONS)[number][] {
  return GROUP_OPTIONS.filter((name) => (dataset as Record<string, unknown>)[name] !== undefined);
}

function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((entry, i) => Object.is(entry, b[i]));
  }
  return Object.is(a, b);
}
