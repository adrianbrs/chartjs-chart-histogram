import type {Chart} from 'chart.js';
import {isObject, resolveObjectKey} from 'chart.js/helpers';
import {resolveSource} from './source.js';

/** The key read from object data when the dataset's `parsing` names none. */
const DEFAULT_KEY = 'y';

/**
 * The raw values of a histogram dataset, for `computeBins`.
 *
 * Per entry: a number or a string is passed on as it is, and the core decides whether it
 * is valid. An object is read through `parsing.key` (default `y`; a dotted path reaches
 * into nested objects). A two-element array, Chart.js's `[x, y]` form, gives its second
 * element. Anything else is passed on and counted as dropped by the core.
 * @param data - the dataset's `data`
 * @param parsing - the resolved `parsing` option of the dataset
 */
export function readValues(data: unknown, parsing: unknown): readonly unknown[] {
  if (!Array.isArray(data)) {
    return [];
  }
  // The common case, plain numbers, is passed on without a copy.
  if (!(data as unknown[]).some((entry) => typeof entry === 'object' && entry !== null)) {
    return data as unknown[];
  }
  const key =
    isObject(parsing) && typeof (parsing as {key?: unknown}).key === 'string'
      ? (parsing as {key: string}).key
      : DEFAULT_KEY;
  return (data as unknown[]).map((entry) => {
    if (Array.isArray(entry)) {
      return entry.length === 2 ? (entry[1] as unknown) : undefined;
    }
    if (isObject(entry)) {
      return resolveObjectKey(entry, key) as unknown;
    }
    return entry;
  });
}

/**
 * The weights for `computeBins`, from the dataset's `weights` option: an array is one
 * weight per entry of `data`; a string names the key to read from each object entry,
 * and an entry that is not an object has no weight. `undefined` and `null` mean no
 * weights. Anything else is passed on, and the core warns about it.
 * @param data - the array the values come from
 * @param weights - the resolved `weights` option
 */
export function readWeights(data: unknown, weights: unknown): ArrayLike<unknown> | undefined {
  if (weights === undefined || weights === null) {
    return undefined;
  }
  if (typeof weights === 'string') {
    const entries = Array.isArray(data) ? (data as unknown[]) : [];
    return entries.map((entry) =>
      isObject(entry) ? (resolveObjectKey(entry, weights) as unknown) : undefined
    );
  }
  return weights as ArrayLike<unknown>;
}

/** The options that decide where a histogram dataset's input comes from. */
export interface InputOptions {
  source?: unknown;
  parsing?: unknown;
  weights?: unknown;
}

/** What a histogram dataset bins. */
export type DatasetInput =
  | {kind: 'values'; values: readonly unknown[]; weights: ArrayLike<unknown> | undefined}
  | {kind: 'records'; records: readonly unknown[]}
  | {kind: 'missing-source'};

/**
 * Chooses the input of a histogram dataset:
 * - with `source`, the raw values of that dataset; the histogram's own `data` is ignored;
 * - with `parsing: false`, the dataset's own `data` as pre-binned `{x0, x1, y}` records;
 * - otherwise, the dataset's own raw values.
 * @param chart - the chart
 * @param index - the histogram dataset's index
 * @param options - its resolved options
 */
export function datasetInput(chart: Chart, index: number, options: InputOptions): DatasetInput {
  const {source, parsing, weights} = options;
  if (source !== undefined && source !== null) {
    const resolved = resolveSource(chart, index, source);
    if (!resolved) {
      return {kind: 'missing-source'};
    }
    return {
      kind: 'values',
      values: readValues(resolved.data, parsing),
      weights: readWeights(resolved.data, weights)
    };
  }
  const data = chart.data.datasets[index]?.data as unknown;
  if (parsing === false) {
    return {kind: 'records', records: Array.isArray(data) ? (data as unknown[]) : []};
  }
  return {kind: 'values', values: readValues(data, parsing), weights: readWeights(data, weights)};
}
