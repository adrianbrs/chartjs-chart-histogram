import fc from 'fast-check';
import type {BinOptions, Rule} from '../../../src/core/index.js';

/** 100 runs locally; CI sets `FC_NUM_RUNS=1000`. */
fc.configureGlobal({numRuns: Number(process.env.FC_NUM_RUNS ?? 100)});

/** Values that broke other libraries, or that sit exactly on common edges. */
const adversarial = fc.constantFrom(
  0.1 + 0.2,
  0.3,
  0.07,
  0.1,
  -0,
  0,
  1,
  Number.MIN_VALUE,
  2 ** 53,
  2 ** 53 + 2,
  1e300,
  -1e300,
  0.8999999999999999,
  1.9999999999999998
);

/** Finite numbers: ordinary, extreme, adversarial, and decimals that land on edges. */
export const finite = fc.oneof(
  {weight: 4, arbitrary: fc.double({min: -1e6, max: 1e6, noNaN: true})},
  {weight: 1, arbitrary: fc.double({noNaN: true, noDefaultInfinity: true})},
  {weight: 2, arbitrary: adversarial},
  {weight: 2, arbitrary: fc.integer({min: -20, max: 20})},
  {weight: 2, arbitrary: fc.integer({min: -50, max: 50}).map((k) => k / 10)}
);

const invalid = fc.constantFrom(null, undefined, NaN, Infinity, -Infinity, 'abc', '', '  ');

/** Raw input: mostly finite numbers, some numeric strings and invalid entries. */
export const values = fc.array(
  fc.oneof(
    {weight: 16, arbitrary: finite},
    {weight: 1, arbitrary: finite.map(String)},
    {weight: 2, arbitrary: invalid}
  ),
  {maxLength: 200}
);

export const rule = fc.constantFrom<Rule>(
  'sqrt',
  'sturges',
  'rice',
  'scott',
  'fd',
  'doane',
  'auto'
);

export const edges = fc.array(finite, {minLength: 2, maxLength: 20});

/** Every option, each present or not, including invalid settings that must fall back. */
export const options: fc.Arbitrary<BinOptions> = fc.record(
  {
    bins: fc.oneof(
      rule,
      fc.integer({min: 1, max: 60}),
      fc.double({min: 0.5, max: 60, noNaN: true}),
      edges,
      fc.constantFrom(0, -1, NaN)
    ),
    binWidth: fc.oneof(
      fc.double({min: 1e-3, max: 1e3, noNaN: true}),
      fc.constantFrom(0.1, 0.01, 1, 0)
    ),
    binStart: finite,
    domain: fc.tuple(finite, finite),
    closed: fc.constantFrom('left', 'right'),
    stat: fc.constantFrom('count', 'relative', 'percent', 'density'),
    cumulative: fc.constantFrom(false, 'forward', 'reverse'),
    maxBins: fc.integer({min: 1, max: 300})
  },
  {requiredKeys: []}
) as fc.Arbitrary<BinOptions>;

/**
 * The range `computeBins` keeps values in: explicit edges set it; otherwise `binStart`
 * or `domain[0]` is the lower bound and `domain[1]` the upper one. Invalid settings are
 * ignored, as `computeBins` ignores them.
 */
export function bounds(opts: BinOptions): [number, number] {
  const {bins, binStart, domain} = opts;
  if (Array.isArray(bins)) {
    const distinct = new Set(bins as number[]);
    if (bins.every((edge) => Number.isFinite(edge)) && distinct.size >= 2) {
      return [Math.min(...distinct), Math.max(...distinct)];
    }
  }
  const validDomain = domain && Number.isFinite(domain[0]) && Number.isFinite(domain[1]);
  const lower =
    binStart !== undefined && Number.isFinite(binStart)
      ? binStart
      : validDomain
        ? Math.min(...domain)
        : -Infinity;
  const upper = validDomain ? Math.max(...domain) : Infinity;
  return [lower, upper];
}

/** The finite numbers of an input, as `computeBins` reads them. */
export function validNumbers(input: readonly unknown[]): number[] {
  const out: number[] = [];
  for (const value of input) {
    const number =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value)
          : NaN;
    if (Number.isFinite(number)) {
      out.push(number);
    }
  }
  return out;
}
