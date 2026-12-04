import {assignSearch, assignUniform} from './assign.js';
import {explicitEdges, precisionLimit, ulp, uniformEdges, widthEdges} from './edges.js';
import {ruleBinCount} from './rules.js';
import {sanitize} from './sanitize.js';
import {applyStat} from './stat.js';
import {extent} from './stats.js';
import type {
  BinCountContext,
  BinOptions,
  BinResult,
  Closed,
  Cumulative,
  Rule,
  Stat,
  WarningCode
} from './types.js';

const DEFAULT_MAX_BINS = 1000;

const RULES: ReadonlySet<unknown> = new Set<Rule>([
  'sqrt',
  'sturges',
  'rice',
  'scott',
  'fd',
  'doane',
  'auto'
]);

type Warn = (code: WarningCode, message: string) => void;

/**
 * How the bins are chosen, after precedence and validation.
 */
type Mode =
  | {kind: 'edges'; edges: number[]}
  | {kind: 'width'; width: number}
  | {kind: 'count'; count: number; rule: 'count' | 'custom'}
  | {kind: 'rule'; rule: Rule};

/**
 * Bins an array of values.
 *
 * Entries that are not finite numbers or numeric strings are dropped, and so are values
 * outside the bounds that `bins` (as edges), `binStart` and `domain` set. Invalid options
 * never throw: each one reports a warning through `onWarn` and falls back to a valid
 * setting.
 * @param values - the raw values
 * @param options - how to bin them
 */
export function computeBins(
  values: ArrayLike<number | null | undefined>,
  options: BinOptions = {}
): BinResult {
  const warn = warner(options.onWarn);
  const closed = oneOf<Closed>(options.closed, ['left', 'right'], 'left', 'closed', warn);
  const stat = oneOf<Stat>(
    options.stat,
    ['count', 'relative', 'percent', 'density'],
    'count',
    'stat',
    warn
  );
  const cumulative = oneOf<Cumulative>(
    options.cumulative,
    [false, 'forward', 'reverse'],
    false,
    'cumulative',
    warn
  );
  const maxBins = readMaxBins(options.maxBins, warn);
  const binStart = readFinite(options.binStart, 'binStart', warn);
  const domain = readDomain(options.domain, warn);

  // Explicit edges win over everything, and set the bounds.
  let edgesMode: Mode | null = null;
  if (Array.isArray(options.bins)) {
    const checked = explicitEdges(options.bins as readonly unknown[]);
    if (checked) {
      if (checked.duplicates) {
        warn('duplicate-edges', 'bins has repeated edges; the duplicates are ignored.');
      }
      edgesMode = {kind: 'edges', edges: checked.edges};
    } else {
      warn(
        'invalid-edges',
        'bins as an edge array needs at least two distinct finite numbers; it is ignored.'
      );
    }
  }

  let lower: number;
  let upper: number;
  if (edgesMode?.kind === 'edges') {
    lower = edgesMode.edges[0];
    upper = edgesMode.edges[edgesMode.edges.length - 1];
  } else {
    lower = binStart ?? domain?.[0] ?? -Infinity;
    upper = domain?.[1] ?? Infinity;
  }

  const {data} = sanitize(values, lower, upper);
  const mode = edgesMode ?? chooseMode(options, data, warn);

  if (data.length === 0) {
    return {
      edges: [],
      counts: [],
      values: [],
      width: null,
      rule: ruleName(mode),
      dropped: values.length
    };
  }

  const {min, max} = extent(data);
  let edges: number[];
  let width: number | null;
  let rule = ruleName(mode);

  if (mode.kind === 'edges') {
    edges = mode.edges;
    width = commonWidth(edges);
  } else {
    const lo = lower === -Infinity ? min : lower;
    const hi = upper === Infinity ? max : upper;
    if (lo === hi && !(mode.kind === 'width' && binStart !== undefined)) {
      // All values equal, or a domain of zero length: one bin centered on the value.
      edges = centeredBin(lo, mode.kind === 'width' ? mode.width : 1, warn);
      width = edges[1] - edges[0];
    } else if (mode.kind === 'width') {
      const built = widthEdges(lo, hi, mode.width, maxBins);
      if (built.edges) {
        edges = built.edges;
        width = mode.width;
      } else {
        if (built.precision && lo === hi) {
          // One value at binStart, with a width too small to add to it.
          edges = centeredBin(lo, mode.width, warn);
          width = edges[1] - edges[0];
        } else {
          if (built.precision) {
            const count = Math.min(built.count, precisionLimit(lo, hi));
            warn(
              'precision',
              `binWidth ${String(mode.width)} is below the floating-point resolution of the data; ${String(count)} equal bins are used instead.`
            );
            edges = uniformEdges(lo, hi, count);
          } else {
            warn(
              'max-bins',
              `binWidth ${String(mode.width)} needs ${String(built.count)} bins, more than maxBins (${String(maxBins)}); ${String(maxBins)} equal bins are used instead.`
            );
            edges = equalBins(lo, hi, maxBins, warn);
          }
          width = (hi - lo) / (edges.length - 1);
        }
      }
    } else {
      let count: number;
      if (mode.kind === 'rule') {
        const result = ruleBinCount(mode.rule, data, {min, max}, hi - lo);
        count = result.count;
        rule = result.rule;
      } else {
        count = mode.count;
      }
      if (count > maxBins) {
        warn(
          'max-bins',
          `${String(count)} bins exceed maxBins (${String(maxBins)}); the count is capped.`
        );
        count = maxBins;
      }
      edges = equalBins(lo, hi, count, warn);
      width = (hi - lo) / (edges.length - 1);
    }
  }

  const counts =
    mode.kind === 'edges' ? assignSearch(data, edges, closed) : assignUniform(data, edges, closed);
  let total = 0;
  for (const count of counts) {
    total += count;
  }
  return {
    edges,
    counts,
    values: applyStat(counts, edges, stat, cumulative),
    width: Number.isFinite(width) ? width : null,
    rule,
    dropped: values.length - total
  };
}

/**
 * Picks the binning mode by precedence: `binWidth`, then a count, rule or function in
 * `bins`. An invalid setting warns and falls through to the next one, ending at `auto`.
 */
function chooseMode(options: BinOptions, data: Float64Array, warn: Warn): Mode {
  const {binWidth, bins} = options;
  if (binWidth !== undefined) {
    if (typeof binWidth === 'number' && binWidth > 0 && Number.isFinite(binWidth)) {
      return {kind: 'width', width: binWidth};
    }
    warn(
      'invalid-bin-width',
      `binWidth must be a positive finite number, got ${describe(binWidth)}; it is ignored.`
    );
  }
  if (bins === undefined || Array.isArray(bins)) {
    // An edge array reaches here only when it was invalid, and has already warned.
    return {kind: 'rule', rule: 'auto'};
  }
  if (typeof bins === 'function') {
    if (data.length === 0) {
      // Nothing to bin: the function is not called.
      return {kind: 'count', count: 1, rule: 'custom'};
    }
    let count: unknown;
    try {
      const {min, max} = extent(data);
      const context: BinCountContext = {values: data, count: data.length, min, max};
      count = bins(context);
    } catch (error) {
      warn('callback-failed', `the bins function threw (${describe(error)}); 'auto' is used.`);
      return {kind: 'rule', rule: 'auto'};
    }
    if (isCount(count)) {
      return {kind: 'count', count: Math.ceil(count), rule: 'custom'};
    }
    warn(
      'callback-failed',
      `the bins function must return a positive number, got ${describe(count)}; 'auto' is used.`
    );
    return {kind: 'rule', rule: 'auto'};
  }
  if (isCount(bins)) {
    return {kind: 'count', count: Math.ceil(bins), rule: 'count'};
  }
  if (RULES.has(bins)) {
    return {kind: 'rule', rule: bins as Rule};
  }
  warn(
    'invalid-bins',
    `bins must be a positive number, a rule name, a function or an edge array, got ${describe(bins)}; 'auto' is used.`
  );
  return {kind: 'rule', rule: 'auto'};
}

function ruleName(mode: Mode): BinResult['rule'] {
  switch (mode.kind) {
    case 'edges':
      return 'edges';
    case 'width':
      return 'width';
    default:
      return mode.rule;
  }
}

/**
 * `count` equal bins over `[lo, hi]`, with fewer bins when the step would fall below the
 * floating-point resolution at that magnitude.
 */
function equalBins(lo: number, hi: number, count: number, warn: Warn): number[] {
  const limit = precisionLimit(lo, hi);
  if (count > limit) {
    warn(
      'precision',
      `${String(count)} bins are too narrow for the floating-point resolution of the data; ${String(limit)} are used.`
    );
    return uniformEdges(lo, hi, limit);
  }
  return uniformEdges(lo, hi, count);
}

/**
 * One bin of the given width centered on `value`. Near the limits of floating-point
 * resolution the bin is widened until its edges differ from the value.
 */
function centeredBin(value: number, width: number, warn: Warn): number[] {
  const half = width / 2;
  const lo = value - half;
  const hi = value + half;
  if (lo < value && hi > value && Number.isFinite(lo) && Number.isFinite(hi)) {
    return [lo, hi];
  }
  warn(
    'precision',
    `a bin of width ${String(width)} cannot be centered on ${String(value)}; it is widened.`
  );
  // At ±Number.MAX_VALUE the value itself becomes the outer edge, which the outermost bin
  // includes.
  const wide = 2 * ulp(Math.abs(value));
  return [Math.max(value - wide, -Number.MAX_VALUE), Math.min(value + wide, Number.MAX_VALUE)];
}

/**
 * The common width of explicit edges, or `null` when the widths differ by more than
 * rounding noise.
 */
function commonWidth(edges: readonly number[]): number | null {
  const first = edges[1] - edges[0];
  for (let i = 2; i < edges.length; i++) {
    const width = edges[i] - edges[i - 1];
    if (Math.abs(width - first) > 1e-9 * first) {
      return null;
    }
  }
  return first;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Number.isFinite(value);
}

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T, name: string, warn: Warn): T {
  if (value === undefined) {
    return fallback;
  }
  if ((allowed as readonly unknown[]).includes(value)) {
    return value as T;
  }
  warn(
    'invalid-option',
    `${name} must be one of ${allowed.map(describe).join(', ')}, got ${describe(value)}; ${describe(fallback)} is used.`
  );
  return fallback;
}

function readMaxBins(value: unknown, warn: Warn): number {
  if (value === undefined) {
    return DEFAULT_MAX_BINS;
  }
  if (typeof value === 'number' && value >= 1 && Number.isFinite(value)) {
    return Math.floor(value);
  }
  warn(
    'invalid-option',
    `maxBins must be a finite number of at least 1, got ${describe(value)}; ${String(DEFAULT_MAX_BINS)} is used.`
  );
  return DEFAULT_MAX_BINS;
}

function readFinite(value: unknown, name: string, warn: Warn): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value + 0;
  }
  warn('invalid-option', `${name} must be a finite number, got ${describe(value)}; it is ignored.`);
  return undefined;
}

function readDomain(value: unknown, warn: Warn): [number, number] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  ) {
    const a = value[0] + 0;
    const b = value[1] + 0;
    if (a > b) {
      warn('domain-swapped', `domain [${String(a)}, ${String(b)}] is reversed; it is swapped.`);
      return [b, a];
    }
    return [a, b];
  }
  warn(
    'invalid-option',
    `domain must be two finite numbers, got ${describe(value)}; it is ignored.`
  );
  return undefined;
}

function describe(value: unknown): string {
  if (typeof value === 'string') {
    return `'${value}'`;
  }
  if (value instanceof Error) {
    return value.message;
  }
  if (Array.isArray(value)) {
    return `[${value.map(describe).join(', ')}]`;
  }
  if (typeof value === 'function') {
    return 'a function';
  }
  return String(value);
}

function warner(onWarn: BinOptions['onWarn']): Warn {
  if (typeof onWarn === 'function') {
    return onWarn;
  }
  return (code, message) => {
    // The one place the core writes to the console: no callback was given.
    // eslint-disable-next-line no-console
    console.warn(`chartjs-chart-histogram: ${message} (${code})`);
  };
}
