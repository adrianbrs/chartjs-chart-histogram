import type {BinResult} from './types.js';

/**
 * Bins an array of values.
 *
 * Placeholder: it puts every valid value in one bin from the minimum to the maximum.
 * Milestone M1 replaces the body with the real binning rules and adds the options.
 * @param values - the raw values; entries that are not finite numbers are dropped
 */
export function computeBins(values: ArrayLike<number | null | undefined>): BinResult {
  let min = Infinity;
  let max = -Infinity;
  let count = 0;

  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (value < min) {
        min = value;
      }
      if (value > max) {
        max = value;
      }
      count++;
    }
  }

  const dropped = values.length - count;

  if (count === 0) {
    return {edges: [], counts: [], values: [], width: null, rule: 'count', dropped};
  }

  if (min === max) {
    // All values equal: one bin of width 1 centered on the value.
    min -= 0.5;
    max += 0.5;
  }

  return {
    edges: [min, max],
    counts: [count],
    values: [count],
    width: max - min,
    rule: 'count',
    dropped
  };
}
