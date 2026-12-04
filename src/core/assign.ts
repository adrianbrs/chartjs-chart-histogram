import type {Closed} from './types.js';

/**
 * Counts values into equal bins.
 *
 * The index comes from one division, `floor((v - lo) / (hi - lo) * n)`, and is then
 * corrected against the stored edges, which absorbs rounding in the division and in the
 * edges themselves. This is numpy's method. When the span overflows, it falls back to
 * binary search.
 * @param data - the values
 * @param edges - increasing edges, at least two
 * @param closed - which side of each bin is inclusive
 * @param weights - the weight of each value; each counts 1 without them
 */
export function assignUniform(
  data: Float64Array,
  edges: readonly number[],
  closed: Closed,
  weights: Float64Array | null = null
): number[] {
  const n = edges.length - 1;
  const lo = edges[0];
  const hi = edges[n];
  const span = hi - lo;
  if (!Number.isFinite(span)) {
    return assignSearch(data, edges, closed, weights);
  }
  const counts = new Array<number>(n).fill(0);
  const last = n - 1;
  for (let k = 0; k < data.length; k++) {
    const value = data[k];
    if (value < lo || value > hi) {
      continue;
    }
    const position = ((value - lo) / span) * n;
    let i: number;
    if (closed === 'left') {
      i = Math.min(Math.floor(position), last);
      while (i > 0 && value < edges[i]) {
        i--;
      }
      while (i < last && value >= edges[i + 1]) {
        i++;
      }
    } else {
      i = Math.max(Math.ceil(position) - 1, 0);
      while (i < last && value > edges[i + 1]) {
        i++;
      }
      while (i > 0 && value <= edges[i]) {
        i--;
      }
    }
    counts[i] = counts[i] + (weights ? weights[k] : 1);
  }
  return counts;
}

/**
 * Counts values into bins of any widths by binary search over the edges.
 * @param data - the values
 * @param edges - increasing edges, at least two
 * @param closed - which side of each bin is inclusive
 * @param weights - the weight of each value; each counts 1 without them
 */
export function assignSearch(
  data: Float64Array,
  edges: readonly number[],
  closed: Closed,
  weights: Float64Array | null = null
): number[] {
  const n = edges.length - 1;
  const lo = edges[0];
  const hi = edges[n];
  const counts = new Array<number>(n).fill(0);
  for (let k = 0; k < data.length; k++) {
    const value = data[k];
    if (value < lo || value > hi) {
      continue;
    }
    let a: number;
    let b: number;
    if (closed === 'left') {
      // The first interior edge above the value; the bin ends there.
      a = 1;
      b = n;
      while (a < b) {
        const m = (a + b) >>> 1;
        if (value < edges[m]) {
          b = m;
        } else {
          a = m + 1;
        }
      }
      a--;
    } else {
      // The last interior edge below the value; the bin starts there.
      a = 0;
      b = n - 1;
      while (a < b) {
        const m = (a + b + 1) >>> 1;
        if (edges[m] < value) {
          a = m;
        } else {
          b = m - 1;
        }
      }
    }
    counts[a] = counts[a] + (weights ? weights[k] : 1);
  }
  return counts;
}
