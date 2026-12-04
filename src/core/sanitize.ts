/**
 * Valid values, and how many entries were not.
 */
export interface Sanitized {
  /** The valid values inside the bounds, in input order. */
  data: Float64Array;
  /** Number of entries that are not valid or are outside the bounds. */
  dropped: number;
}

/**
 * Reads one entry as a number.
 *
 * A finite number is kept, with `-0` read as `0`. A string is read with `Number` unless it
 * is blank. Everything else, and any result that is not finite, gives `NaN`.
 * @param value - one input entry
 */
export function toNumber(value: unknown): number {
  let number = NaN;
  if (typeof value === 'number') {
    number = value;
  } else if (typeof value === 'string' && value.trim() !== '') {
    number = Number(value);
  }
  if (!Number.isFinite(number)) {
    return NaN;
  }
  // -0 and 0 bin the same; keeping -0 would only show up in edges.
  return number === 0 ? 0 : number;
}

/**
 * Copies the valid values that lie inside `[lower, upper]`.
 *
 * The loop reads by index, so the holes of a sparse array read as `undefined` and are
 * dropped. The input is never written to.
 * @param values - the raw input
 * @param lower - the smallest value to keep; `-Infinity` for no bound
 * @param upper - the largest value to keep; `Infinity` for no bound
 */
export function sanitize(values: ArrayLike<unknown>, lower: number, upper: number): Sanitized {
  const length = values.length;
  const buffer = new Float64Array(length);
  let count = 0;
  for (let i = 0; i < length; i++) {
    const value = toNumber(values[i]);
    if (value >= lower && value <= upper) {
      buffer[count++] = value;
    }
  }
  return {
    data: count === length ? buffer : buffer.slice(0, count),
    dropped: length - count
  };
}
