import {describe, oneOf, readDomain, readWeights, warner} from './options.js';
import type {Warn} from './options.js';
import {sanitize} from './sanitize.js';
import {extent, pairwiseSum} from './stats.js';
import type {Bandwidth, DensityCurve, DensityOptions, DensityResult, Kernel} from './types.js';

const DEFAULT_POINTS = 512;

/** Above this many kernel evaluations, the values are first binned onto a grid. */
const DIRECT_LIMIT = 1e7;

/** Number of grid points of the binned estimate. */
const GRID = 2048;

/** How far the default range reaches past the data, in bandwidths. */
const CUT = 3;

const SQRT_2PI = Math.sqrt(2 * Math.PI);

/**
 * A density curve of an array of values: a Gaussian kernel density estimate, or the
 * normal distribution with the values' mean and standard deviation.
 *
 * The estimate follows `scipy.stats.gaussian_kde`: the density at `x` is the weighted
 * mean of normal densities centred on the values, with standard deviation `h`, the
 * bandwidth. The Scott and Silverman rules set `h` to the sample standard deviation times
 * `n^(-1/5)` and `(3n/4)^(-1/5)` (Scott, 1992; Silverman, 1986), where `n` is the effective
 * sample size `(Σw)² / Σw²`, and the deviation is weighted as numpy's `cov` with
 * `aweights` weights it.
 *
 * Up to 10^7 kernel evaluations (values times points) the sum is direct. Above that the
 * values are first binned linearly onto 2,048 grid points, which changes the curve by
 * well under 1% of its peak.
 *
 * Fewer than two distinct values (with a positive weight) give no curve and the warning
 * `density-degenerate`. Invalid options never throw: each reports a warning through
 * `onWarn` and falls back to its default.
 * @param values - the raw values, read as `computeBins` reads them
 * @param options - the curve to compute
 */
export function computeDensity(
  values: ArrayLike<number | null | undefined>,
  options: DensityOptions = {}
): DensityResult {
  const warn = warner(options.onWarn);
  const curve = oneOf<DensityCurve>(options.curve, ['kde', 'normal'], 'kde', 'curve', warn);
  oneOf<Kernel>(options.kernel, ['gaussian'], 'gaussian', 'kernel', warn);
  const bandwidth = readBandwidth(options.bandwidth, warn);
  const points = readPoints(options.points, warn);
  const domain = readDomain(options.domain, warn);
  const none: DensityResult = {x: [], y: [], bandwidth: null};

  const sanitized = sanitize(
    values,
    domain?.[0] ?? -Infinity,
    domain?.[1] ?? Infinity,
    readWeights(options.weights, warn)
  );
  if (sanitized.invalidWeights > 0) {
    warn(
      'invalid-weights',
      `${String(sanitized.invalidWeights)} values have a missing, non-finite or negative weight; they are dropped.`
    );
  }
  const {data, weights} = positive(sanitized.data, sanitized.weights);
  const {min, max} = data.length > 0 ? extent(data) : {min: 0, max: 0};
  if (!(min < max)) {
    degenerate(warn, 'fewer than 2 distinct values with a positive weight');
    return none;
  }

  const spread = weightedSpread(data, weights, min, max);
  let h: number;
  if (curve === 'normal') {
    h = spread.sd;
  } else if (typeof bandwidth === 'number') {
    h = bandwidth;
  } else {
    // The sample deviation: numpy's `cov` divides by `1 - Σw²/(Σw)²`, which is `(n-1)/n`
    // without weights.
    const sd = spread.sd / Math.sqrt(1 - 1 / spread.neff);
    const factor =
      bandwidth === 'scott' ? Math.pow(spread.neff, -0.2) : Math.pow((spread.neff * 3) / 4, -0.2);
    h = sd * factor;
  }
  const inverse = 1 / h;
  if (!(Number.isFinite(h) && Number.isFinite(inverse))) {
    const name = curve === 'normal' ? 'standard deviation' : 'bandwidth';
    degenerate(warn, `the ${name} (${String(h)}) is out of the range of doubles`);
    return none;
  }

  const [lo, hi] = domain ?? [
    Math.max(min - CUT * h, -Number.MAX_VALUE),
    Math.min(max + CUT * h, Number.MAX_VALUE)
  ];
  const x = linspace(lo, hi, points);
  let y: number[];
  if (curve === 'normal') {
    const norm = inverse / SQRT_2PI;
    y = x.map((position) => {
      const z = (position - spread.mean) / h;
      return norm * Math.exp(-0.5 * z * z);
    });
  } else if (data.length * points > DIRECT_LIMIT) {
    const grid = linearBinning(data, weights, min, max);
    y = kernelSum(x, grid.centers, grid.weights, h, spread.total);
  } else {
    y = kernelSum(x, data, weights, h, spread.total);
  }
  return {x, y, bandwidth: curve === 'normal' ? null : h};
}

function degenerate(warn: Warn, reason: string): void {
  warn('density-degenerate', `${reason}: there is no density curve.`);
}

function readBandwidth(value: unknown, warn: Warn): Bandwidth {
  if (value === undefined || value === 'scott' || value === 'silverman') {
    return value ?? 'scott';
  }
  if (typeof value === 'number' && value > 0 && Number.isFinite(value)) {
    return value;
  }
  warn(
    'invalid-option',
    `bandwidth must be 'scott', 'silverman' or a positive finite number, got ${describe(value)}; 'scott' is used.`
  );
  return 'scott';
}

function readPoints(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return DEFAULT_POINTS;
  }
  if (typeof value === 'number' && value >= 2 && Number.isFinite(value)) {
    return Math.floor(value);
  }
  warn(
    'invalid-option',
    `points must be a finite number of at least 2, got ${describe(value)}; ${String(DEFAULT_POINTS)} is used.`
  );
  return DEFAULT_POINTS;
}

/**
 * The values with a positive weight, and their weights divided by the largest, so that no
 * sum of squared weights overflows (all 1 without weights). Scaling every weight by the
 * same factor leaves the curve unchanged.
 */
function positive(
  data: Float64Array,
  weights: Float64Array | null
): {data: Float64Array; weights: Float64Array} {
  if (!weights) {
    return {data, weights: new Float64Array(data.length).fill(1)};
  }
  let largest = 0;
  for (const weight of weights) {
    largest = Math.max(largest, weight);
  }
  const kept = new Float64Array(data.length);
  const keptWeights = new Float64Array(data.length);
  let count = 0;
  for (let i = 0; i < data.length; i++) {
    if (weights[i] > 0) {
      kept[count] = data[i];
      keptWeights[count++] = weights[i] / largest;
    }
  }
  return {data: kept.slice(0, count), weights: keptWeights.slice(0, count)};
}

/** Weighted mean and standard deviation, the total weight, and the effective size. */
interface Spread {
  mean: number;
  /** The population deviation, `sqrt(Σw(x - mean)² / Σw)`. */
  sd: number;
  /** `Σw`. */
  total: number;
  /** `(Σw)² / Σw²`. */
  neff: number;
}

/**
 * The weighted moments of the values, with numpy's pairwise sums.
 *
 * As in `moments`, values are first divided by the power of two at or above the largest
 * magnitude, so that no square overflows; a power of two divides exactly. The sum of
 * squares uses the corrected two-pass formula `Σw·d² - (Σw·d)² / Σw` with `d = x - mean`
 * (Chan, Golub and LeVeque, 1983), which cancels the rounding error of the mean: values
 * with a large mean and a small spread keep every digit of their deviation.
 * @param data - at least two distinct values
 * @param weights - a positive weight per value, at most 1
 */
function weightedSpread(
  data: Float64Array,
  weights: Float64Array,
  min: number,
  max: number
): Spread {
  const n = data.length;
  const magnitude = Math.max(Math.abs(min), Math.abs(max));
  const scale = Math.pow(2, Math.min(Math.ceil(Math.log2(magnitude)), 1023));
  const terms = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    terms[i] = weights[i] * weights[i];
  }
  const total = pairwiseSum(weights, 0, n);
  const neff = (total * total) / pairwiseSum(terms, 0, n);
  for (let i = 0; i < n; i++) {
    terms[i] = weights[i] * (data[i] / scale);
  }
  const mean = pairwiseSum(terms, 0, n) / total;
  const squares = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const deviation = data[i] / scale - mean;
    terms[i] = weights[i] * deviation;
    squares[i] = terms[i] * deviation;
  }
  const correction = pairwiseSum(terms, 0, n);
  const variance = (pairwiseSum(squares, 0, n) - (correction * correction) / total) / total;
  return {mean: mean * scale, sd: Math.sqrt(variance) * scale, total, neff};
}

/**
 * `count` evenly spaced numbers from `lo` to `hi`, computed as numpy's `linspace` does:
 * `lo + k * step`, with the last one set to `hi`. The arithmetic runs on halves, which
 * gives the same numbers but cannot overflow when the range is wider than the largest
 * double.
 */
function linspace(lo: number, hi: number, count: number): number[] {
  const halfStep = (hi / 2 - lo / 2) / (count - 1);
  const x = Array.from({length: count}, (_, k) => (k * halfStep + lo / 2) * 2);
  x[count - 1] = hi;
  return x;
}

/**
 * Linear binning: each value's weight is shared between the two grid points around it,
 * in proportion to its distance from each. The grid spans the values.
 */
function linearBinning(
  data: Float64Array,
  weights: Float64Array,
  min: number,
  max: number
): {centers: Float64Array; weights: Float64Array} {
  const centers = Float64Array.from(linspace(min, max, GRID));
  const grid = new Float64Array(GRID);
  const halfStep = (max / 2 - min / 2) / (GRID - 1);
  for (let i = 0; i < data.length; i++) {
    const t = (data[i] / 2 - min / 2) / halfStep;
    const j = Math.min(Math.floor(t), GRID - 2);
    const fraction = t - j;
    grid[j] += weights[i] * (1 - fraction);
    grid[j + 1] += weights[i] * fraction;
  }
  return {centers, weights: grid};
}

/** The weighted mean of Gaussian kernels of bandwidth `h` centred on `centers`, at each `x`. */
function kernelSum(
  x: readonly number[],
  centers: Float64Array,
  weights: Float64Array,
  h: number,
  total: number
): number[] {
  const norm = 1 / h / SQRT_2PI / total;
  return x.map((position) => {
    let sum = 0;
    for (let i = 0; i < centers.length; i++) {
      const z = (position - centers[i]) / h;
      sum += weights[i] * Math.exp(-0.5 * z * z);
    }
    return sum * norm;
  });
}
