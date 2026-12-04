import {moments, quantiles, type Extent} from './stats.js';
import type {RuleName} from './types.js';

/**
 * A bin count, and the rule that produced it: a width rule whose width is 0 falls back
 * to `sturges`.
 */
export interface RuleResult {
  count: number;
  rule: RuleName;
}

/**
 * Evaluates a rule on the data.
 *
 * `sqrt`, `sturges`, `rice` and `doane` give a count in closed form. `scott`, `fd` and
 * `auto` give a width as numpy computes it, turned into a count with `ceil(range / width)`.
 * A width of 0 (constant data inside a wider domain, or an IQR of 0 for `fd`) and `doane`
 * on fewer than 3 values fall back to `sturges`.
 * @param rule - the rule name
 * @param data - the valid values, at least one
 * @param extent - their smallest and largest value
 * @param range - the span the bins cover: the domain or the data extent
 */
export function ruleBinCount(
  rule: RuleName,
  data: Float64Array,
  extent: Extent,
  range: number
): RuleResult {
  const n = data.length;
  const ptp = extent.max - extent.min;
  let width = 0;
  switch (rule) {
    case 'sqrt':
      return {count: Math.ceil(Math.sqrt(n)), rule};
    case 'sturges':
      return sturges(n);
    case 'rice':
      return {count: Math.ceil(2 * Math.cbrt(n)), rule};
    case 'doane': {
      const {sd, g1} = moments(data, extent.min, extent.max);
      if (n < 3 || sd === 0) {
        return sturges(n);
      }
      const sg1 = Math.sqrt((6 * (n - 2)) / ((n + 1) * (n + 3)));
      return {count: Math.ceil(1 + Math.log2(n) + Math.log2(1 + Math.abs(g1) / sg1)), rule};
    }
    case 'scott':
      width =
        Math.pow((24 * Math.sqrt(Math.PI)) / n, 1 / 3) * moments(data, extent.min, extent.max).sd;
      break;
    case 'fd':
      width = fdWidth(data);
      break;
    case 'auto': {
      // numpy 2.3 and later: the smaller of a relaxed FD width and the Sturges width.
      const sqrtWidth = ptp / Math.sqrt(n);
      const sturgesWidth = ptp / (Math.log2(n) + 1);
      width = Math.min(Math.max(fdWidth(data), sqrtWidth / 2), sturgesWidth);
      break;
    }
  }
  if (!(width > 0)) {
    return sturges(n);
  }
  // Near the largest doubles the width itself can overflow: Infinity / Infinity is NaN
  // and x / Infinity is 0. Both mean one bin.
  const count = Math.ceil(range / width);
  return {count: count >= 1 ? count : 1, rule};
}

function sturges(n: number): RuleResult {
  return {count: Math.ceil(Math.log2(n)) + 1, rule: 'sturges'};
}

/** Freedman-Diaconis width, `2 * IQR * n ** (-1/3)`, as numpy writes it. */
function fdWidth(data: Float64Array): number {
  const [q75, q25] = quantiles(data, [0.75, 0.25]) as [number, number];
  return 2 * (q75 - q25) * Math.pow(data.length, -1 / 3);
}
