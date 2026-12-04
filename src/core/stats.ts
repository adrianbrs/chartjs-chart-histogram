/**
 * The smallest and the largest value.
 */
export interface Extent {
  min: number;
  max: number;
}

/**
 * Population moments of a sample.
 */
export interface Moments {
  mean: number;
  /** Population standard deviation (divides by n), as numpy's `std`. */
  sd: number;
  /** Mean of the cubed standardized values, as in numpy's Doane estimator; 0 when sd is 0. */
  g1: number;
}

/**
 * Smallest and largest value of a non-empty array, with a loop: spread arguments overflow
 * the call stack on large arrays.
 * @param data - at least one value
 */
export function extent(data: Float64Array): Extent {
  let min = data[0];
  let max = min;
  for (let i = 1; i < data.length; i++) {
    const value = data[i];
    if (value < min) {
      min = value;
    } else if (value > max) {
      max = value;
    }
  }
  return {min, max};
}

/**
 * Mean, population standard deviation and skewness, in the order numpy computes them:
 * the mean, then the mean squared deviation, then the mean cubed standardized value.
 *
 * Values are first divided by the power of two at or above the largest magnitude, so that
 * squares of values near 1e300 cannot overflow. A power of two divides exactly, so the
 * result matches the unscaled computation wherever that one does not overflow: symmetric
 * data keeps a skewness of exactly 0.
 * @param data - at least one value
 * @param min - the smallest value
 * @param max - the largest value
 */
export function moments(data: Float64Array, min: number, max: number): Moments {
  const magnitude = Math.max(Math.abs(min), Math.abs(max));
  if (magnitude === 0) {
    return {mean: 0, sd: 0, g1: 0};
  }
  // 2^1024 is Infinity: above 2^1023 the scaled values reach 2, which is still safe.
  const scale = Math.pow(2, Math.min(Math.ceil(Math.log2(magnitude)), 1023));
  const n = data.length;
  const deviations = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    deviations[i] = data[i] / scale;
  }
  const mean = pairwiseSum(deviations, 0, n) / n;
  const terms = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const deviation = deviations[i] - mean;
    deviations[i] = deviation;
    terms[i] = deviation * deviation;
  }
  const sd = Math.sqrt(pairwiseSum(terms, 0, n) / n);
  let g1 = 0;
  if (sd > 0) {
    for (let i = 0; i < n; i++) {
      const z = deviations[i] / sd;
      terms[i] = z * z * z;
    }
    g1 = pairwiseSum(terms, 0, n) / n;
  }
  return {mean: mean * scale, sd: sd * scale, g1};
}

/**
 * numpy's pairwise summation: eight running sums over blocks of up to 128 values, and
 * halves above that. The rounding error grows with the logarithm of n instead of with n,
 * and the result equals numpy's `sum` bit for bit.
 *
 * Ported from `pairwise_sum` in NumPy 2.5.5, `numpy/_core/src/umath/loops_utils.h.src`.
 * Copyright (c) 2005-2025, NumPy Developers. BSD-3-Clause; see THIRD-PARTY-NOTICES.md.
 */
export function pairwiseSum(array: Float64Array, start: number, n: number): number {
  if (n < 8) {
    let sum = -0;
    for (let i = start; i < start + n; i++) {
      sum += array[i];
    }
    return sum;
  }
  if (n <= 128) {
    const r = array.slice(start, start + 8);
    const blocks = n - (n % 8);
    for (let i = 8; i < blocks; i += 8) {
      for (let j = 0; j < 8; j++) {
        r[j] += array[start + i + j];
      }
    }
    let sum = r[0] + r[1] + (r[2] + r[3]) + (r[4] + r[5] + (r[6] + r[7]));
    for (let i = blocks; i < n; i++) {
      sum += array[start + i];
    }
    return sum;
  }
  let half = Math.floor(n / 2);
  half -= half % 8;
  return pairwiseSum(array, start, half) + pairwiseSum(array, start + half, n - half);
}

/**
 * Quantiles with numpy's default (`linear`) method: position `(n - 1) * q` in the sorted
 * values, interpolated as numpy's `_lerp` does.
 *
 * Works on one scratch copy with quickselect, so the input keeps its order and nothing is
 * sorted in full.
 * @param data - at least one value
 * @param qs - quantiles between 0 and 1
 */
export function quantiles(data: Float64Array, qs: readonly number[]): number[] {
  const scratch = data.slice();
  const last = scratch.length - 1;
  return qs.map((q) => {
    const position = last * q;
    const below = Math.floor(position);
    if (below >= last) {
      select(scratch, last, 0, last);
      return scratch[last];
    }
    select(scratch, below, 0, last);
    const a = scratch[below];
    // After the selection, everything right of `below` is at least `a`; the next order
    // statistic is the smallest of them.
    let b = Infinity;
    for (let i = below + 1; i <= last; i++) {
      const value = scratch[i];
      if (value < b) {
        b = value;
      }
    }
    const t = position - below;
    const diff = b - a;
    return t >= 0.5 ? b - diff * (1 - t) : a + diff * t;
  });
}

/**
 * Floyd-Rivest selection: after the call, `array[k]` holds the value it would have if the
 * range `left..right` were sorted, with smaller or equal values before it and larger or
 * equal values after it.
 *
 * Ported from `quickselect` in d3-array 3.2.5 (Copyright 2010-2026 Mike Bostock), which is
 * based on https://github.com/mourner/quickselect (Copyright Vladimir Agafonkin). Both ISC;
 * see THIRD-PARTY-NOTICES.md.
 */
function select(array: Float64Array, k: number, left: number, right: number): void {
  while (right > left) {
    if (right - left > 600) {
      // Narrow the range to a sample around k first.
      const n = right - left + 1;
      const m = k - left + 1;
      const z = Math.log(n);
      const s = 0.5 * Math.exp((2 * z) / 3);
      const sd = 0.5 * Math.sqrt((z * s * (n - s)) / n) * (m - n / 2 < 0 ? -1 : 1);
      const newLeft = Math.max(left, Math.floor(k - (m * s) / n + sd));
      const newRight = Math.min(right, Math.floor(k + ((n - m) * s) / n + sd));
      select(array, k, newLeft, newRight);
    }
    const pivot = array[k];
    let i = left;
    let j = right;
    swap(array, left, k);
    if (array[right] > pivot) {
      swap(array, left, right);
    }
    while (i < j) {
      swap(array, i, j);
      i++;
      j--;
      while (array[i] < pivot) {
        i++;
      }
      while (array[j] > pivot) {
        j--;
      }
    }
    if (array[left] === pivot) {
      swap(array, left, j);
    } else {
      j++;
      swap(array, j, right);
    }
    if (j <= k) {
      left = j + 1;
    }
    if (k <= j) {
      right = j - 1;
    }
  }
}

function swap(array: Float64Array, i: number, j: number): void {
  const value = array[i];
  array[i] = array[j];
  array[j] = value;
}
