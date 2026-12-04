/**
 * Valid values, and how many entries were not.
 */
export interface Sanitized {
  /** The valid values inside the bounds, in input order. */
  data: Float64Array;
  /** The weight of each value in `data`, or `null` when no weights were given. */
  weights: Float64Array | null;
  /** Number of entries that are not valid, are outside the bounds, or have no valid weight. */
  dropped: number;
  /** Number of valid values inside the bounds that were dropped for their weight. */
  invalidWeights: number;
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
 * Copies the valid values that lie inside `[lower, upper]`, with their weights.
 *
 * The loop reads by index, so the holes of a sparse array read as `undefined` and are
 * dropped. A weight is read like a value and must also be 0 or more; a value whose
 * weight is not is dropped. The input is never written to.
 * @param values - the raw input
 * @param lower - the smallest value to keep; `-Infinity` for no bound
 * @param upper - the largest value to keep; `Infinity` for no bound
 * @param weights - one weight per value, or `undefined` for none
 */
export function sanitize(
  values: ArrayLike<unknown>,
  lower: number,
  upper: number,
  weights?: ArrayLike<unknown>
): Sanitized {
  const length = values.length;
  const buffer = new Float64Array(length);
  const weightBuffer = weights ? new Float64Array(length) : null;
  let count = 0;
  let invalidWeights = 0;
  for (let i = 0; i < length; i++) {
    const value = toNumber(values[i]);
    if (!(value >= lower && value <= upper)) {
      continue;
    }
    if (weightBuffer && weights) {
      const weight = i < weights.length ? toNumber(weights[i]) : NaN;
      if (!(weight >= 0)) {
        invalidWeights++;
        continue;
      }
      weightBuffer[count] = weight;
    }
    buffer[count++] = value;
  }
  const trim = (array: Float64Array) => (count === length ? array : array.slice(0, count));
  return {
    data: trim(buffer),
    weights: weightBuffer ? trim(weightBuffer) : null,
    dropped: length - count,
    invalidWeights
  };
}
