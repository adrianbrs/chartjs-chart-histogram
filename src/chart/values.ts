import {isObject, resolveObjectKey} from 'chart.js/helpers';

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
