import type {BinOptions, BinResult} from './types.js';

// SPIKE (M0): the smallest binning that lets the controller be tested on real edges.
// Equal-width bins from a count, explicit edges, a count function, or ceil(sqrt(n)).
// Milestone M1 replaces this file.

function finiteValues(values: ArrayLike<unknown>): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (typeof value === 'number' && Number.isFinite(value)) {
      out.push(value);
    }
  }
  return out;
}

function extent(values: readonly number[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) {
      min = value;
    }
    if (value > max) {
      max = value;
    }
  }
  return [min, max];
}

/** Index of the bin holding `value`, or -1. Bins are [a, b), the last one [a, b]. */
function findBin(edges: readonly number[], value: number): number {
  const last = edges.length - 1;
  if (value < edges[0] || value > edges[last]) {
    return -1;
  }
  if (value === edges[last]) {
    return last - 1;
  }
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (edges[mid] <= value) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function count(values: readonly number[], edges: readonly number[]): number[] {
  const counts = new Array<number>(edges.length - 1).fill(0);
  for (const value of values) {
    const index = findBin(edges, value);
    if (index >= 0) {
      counts[index]++;
    }
  }
  return counts;
}

function uniformEdges(min: number, max: number, n: number): number[] {
  if (min === max) {
    return [min - 0.5, max + 0.5];
  }
  const step = (max - min) / n;
  const edges: number[] = [];
  for (let i = 0; i < n; i++) {
    edges.push(min + i * step);
  }
  edges.push(max);
  return edges;
}

function result(
  values: readonly number[],
  edges: number[],
  rule: BinResult['rule'],
  inputLength: number
): BinResult {
  const counts = count(values, edges);
  const total = counts.reduce((sum, c) => sum + c, 0);
  const widths = edges.slice(1).map((edge, i) => edge - edges[i]);
  const equal = widths.every((w) => Math.abs(w - widths[0]) <= 1e-9 * Math.abs(widths[0]));
  return {
    edges,
    counts,
    values: counts.slice(),
    width: equal ? widths[0] : null,
    rule,
    dropped: inputLength - total
  };
}

/**
 * Bins an array of values.
 * @param values - the raw values; entries that are not finite numbers are dropped
 * @param options - binning options
 */
export function computeBins(
  values: ArrayLike<number | null | undefined>,
  options: BinOptions = {}
): BinResult {
  const data = finiteValues(values);
  const {bins} = options;

  if (Array.isArray(bins)) {
    const edges = [...new Set(bins as readonly number[])].sort((a, b) => a - b);
    if (edges.length < 2) {
      return {
        edges: [],
        counts: [],
        values: [],
        width: null,
        rule: 'edges',
        dropped: values.length
      };
    }
    return result(data, edges, 'edges', values.length);
  }

  if (data.length === 0) {
    return {edges: [], counts: [], values: [], width: null, rule: 'count', dropped: values.length};
  }

  const [min, max] = extent(data);
  let n: number;
  let rule: BinResult['rule'];
  if (typeof bins === 'number') {
    n = Math.ceil(bins);
    rule = 'count';
  } else if (typeof bins === 'function') {
    n = Math.ceil(bins({values: data, count: data.length, min, max}));
    rule = 'custom';
  } else {
    n = Math.ceil(Math.sqrt(data.length));
    rule = 'sqrt';
  }
  return result(data, uniformEdges(min, max, Math.max(1, n)), rule, values.length);
}
