/**
 * The smallest step between edges, in units in the last place of the largest edge. A
 * smaller step leaves too few representable numbers in each bin.
 */
const MIN_STEP_ULPS = 4;

/**
 * Number of significant decimal digits kept when interior edges are rounded.
 */
const DIGITS = 14;

/**
 * The largest change, in units in the last place of the magnitude, that rounding may make
 * to an edge. `lo + i * step` is off by at most about 3 units.
 */
const NOISE_ULPS = 4;

/**
 * The distance from `x` to the next larger double, for `x >= 0`.
 * @param x - a finite, non-negative number
 */
export function ulp(x: number): number {
  if (x === 0) {
    return Number.MIN_VALUE;
  }
  let exponent = Math.floor(Math.log2(x));
  // Just below a power of two, Math.log2 rounds up to the next integer: log2 of
  // Number.MAX_VALUE is 1024. The binade of x then starts one power lower.
  if (Math.pow(2, exponent) > x) {
    exponent--;
  }
  return Math.max(Math.pow(2, exponent - 52), Number.MIN_VALUE);
}

/**
 * The largest bin count over `[lo, hi]` whose step is still at least 4 units in the last
 * place of the larger bound; at least 1.
 */
export function precisionLimit(lo: number, hi: number): number {
  const magnitude = Math.max(Math.abs(lo), Math.abs(hi));
  return Math.max(1, Math.floor((hi - lo) / (MIN_STEP_ULPS * ulp(magnitude))));
}

/**
 * Whether `step` is too small for edges of the given magnitude.
 */
export function belowPrecision(step: number, magnitude: number): boolean {
  return step < MIN_STEP_ULPS * ulp(Math.abs(magnitude));
}

/**
 * `n` equal bins from `lo` to `hi`. Edge `i` is `lo + i * step`, never a running sum; the
 * first edge is `lo` and the last is `hi`, both exact.
 * @param lo - the first edge
 * @param hi - the last edge, larger than `lo`
 * @param n - the bin count, at least 1
 */
export function uniformEdges(lo: number, hi: number, n: number): number[] {
  const edges = new Array<number>(n + 1);
  const span = hi - lo;
  edges[0] = lo;
  if (Number.isFinite(span)) {
    const step = span / n;
    for (let i = 1; i < n; i++) {
      edges[i] = lo + i * step;
    }
  } else {
    // The span overflows: split it so that no intermediate value does.
    const loStep = lo / n;
    const hiStep = hi / n;
    for (let i = 1; i < n; i++) {
      edges[i] = lo - i * loStep + i * hiStep;
    }
  }
  edges[n] = hi;
  return roundEdges(edges, 1, n - 1, Math.max(Math.abs(lo), Math.abs(hi)), span / n);
}

/**
 * Bins of a fixed width from `start`. The count is `floor((end - start) / width) + 1`, so
 * the last edge lies beyond `end` and every bin keeps its full width. A quotient within a
 * few units in the last place of a whole number counts as that number: `0.3 / 0.1` is
 * `2.9999999999999996` and still gives 4 bins.
 *
 * Returns only the count when it exceeds `maxBins`, or when the width is below the
 * floating-point resolution at these magnitudes; the caller then builds equal bins.
 * @param start - the first edge
 * @param end - the largest value to cover
 * @param width - the bin width, positive and finite
 * @param maxBins - the largest acceptable count
 */
export function widthEdges(
  start: number,
  end: number,
  width: number,
  maxBins: number
): {edges: number[] | null; count: number; precision: boolean} {
  let quotient = (end - start) / width;
  const whole = Math.round(quotient);
  if (Math.abs(quotient - whole) <= MIN_STEP_ULPS * Number.EPSILON * Math.max(1, whole)) {
    quotient = whole;
  }
  const count = Math.floor(quotient) + 1;
  if (count > maxBins) {
    return {edges: null, count, precision: false};
  }
  const last = start + count * width;
  const magnitude = Math.max(Math.abs(start), Math.abs(last));
  if (!Number.isFinite(last) || belowPrecision(width, magnitude)) {
    return {edges: null, count, precision: true};
  }
  const edges = new Array<number>(count + 1);
  for (let i = 0; i <= count; i++) {
    edges[i] = start + i * width;
  }
  return {edges: roundEdges(edges, 1, count, magnitude, width), count, precision: false};
}

/**
 * Checks and normalizes an edge array: every entry must be a finite number; the result is
 * a sorted copy without duplicates.
 * @param input - the caller's edges, never changed
 * @returns `null` when an entry is invalid or fewer than two distinct edges remain
 */
export function explicitEdges(
  input: readonly unknown[]
): {edges: number[]; duplicates: boolean} | null {
  const sorted: number[] = [];
  for (const edge of input) {
    if (typeof edge !== 'number' || !Number.isFinite(edge)) {
      return null;
    }
    sorted.push(edge === 0 ? 0 : edge);
  }
  sorted.sort((a, b) => a - b);
  const edges: number[] = [];
  for (const edge of sorted) {
    if (edges.length === 0 || edge !== edges[edges.length - 1]) {
      edges.push(edge);
    }
  }
  if (edges.length < 2) {
    return null;
  }
  return {edges, duplicates: edges.length !== sorted.length};
}

/**
 * Rounds `edges[from..to]` to 14 significant digits of the largest magnitude, which
 * removes representation noise such as 0.30000000000000004.
 *
 * An edge takes its rounded value only when that value is within 4 units in the last place
 * of the magnitude, that is, when the difference is representation noise. An edge that
 * is not near a short decimal, such as 20 + 1/7, keeps its computed value: moving it to
 * 14 digits could carry it past a value that lies exactly on it, as `log2(10)` lies on
 * the middle edge of `[0, log2(100)]`.
 *
 * Skipped when the magnitude is 1e13 or more, or so small that 14 digits need more than
 * 100 decimals, and when the step is under 100 rounding units.
 */
function roundEdges(
  edges: number[],
  from: number,
  to: number,
  magnitude: number,
  step: number
): number[] {
  const places = DIGITS - Math.ceil(Math.log10(magnitude));
  if (places < 1 || places > 100 || step < 100 * Math.pow(10, -places)) {
    return edges;
  }
  const noise = NOISE_ULPS * ulp(magnitude);
  const rounded = edges.slice();
  for (let i = from; i <= to; i++) {
    const edge = edges[i];
    // `+ 0` turns the -0 that rounding a tiny negative number gives into 0.
    const short = Number(edge.toFixed(places)) + 0;
    if (Math.abs(short - edge) <= noise) {
      rounded[i] = short;
    }
  }
  // No edge moves by more than 4 units in the last place, and the step is at least 100
  // rounding units, about 100 times more: the edges stay strictly increasing.
  return rounded;
}

/**
 * The common width of explicit edges, or `null` when the widths differ by more than
 * rounding noise.
 */
export function commonWidth(edges: readonly number[]): number | null {
  const first = edges[1] - edges[0];
  for (let i = 2; i < edges.length; i++) {
    const width = edges[i] - edges[i - 1];
    if (Math.abs(width - first) > 1e-9 * first) {
      return null;
    }
  }
  return first;
}
