import fc from 'fast-check';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {BinOptions, BinResult} from '../../../src/core/index.js';
import {ulp} from '../../../src/core/edges.js';
import {bounds, options, validNumbers, values} from './arbitraries.js';

function run(input: unknown[], opts: BinOptions): BinResult {
  return computeBins(input as number[], {...opts, onWarn: () => undefined});
}

/** The valid values inside the bounds that the options set. */
function inBounds(input: readonly unknown[], opts: BinOptions): number[] {
  const [lower, upper] = bounds(opts);
  return validNumbers(input).filter((value) => value >= lower && value <= upper);
}

function total(counts: readonly number[]): number {
  return counts.reduce((sum, count) => sum + count, 0);
}

/** Counts by a linear scan over the result's own edges: the reference assignment. */
function recount(data: readonly number[], edges: readonly number[], right: boolean): number[] {
  const n = edges.length - 1;
  const counts = Array<number>(n).fill(0);
  for (const value of data) {
    for (let i = 0; i < n; i++) {
      const lo = edges[i];
      const hi = edges[i + 1];
      const inside = right
        ? (value > lo || (i === 0 && value === lo)) && value <= hi
        : value >= lo && (value < hi || (i === n - 1 && value === hi));
      if (inside) {
        counts[i] = counts[i] + 1;
        break;
      }
    }
  }
  return counts;
}

describe('properties of computeBins', {timeout: 60_000}, () => {
  it('edges are finite and strictly increasing, and there are at most maxBins bins', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const {edges, counts, values: plotted, rule} = run(input, opts);
        expect(edges.every(Number.isFinite)).toBe(true);
        expect(edges.every((edge, i) => i === 0 || edge > edges[i - 1])).toBe(true);
        expect(edges.length === 0 ? 0 : edges.length - 1).toBe(counts.length);
        expect(plotted).toHaveLength(counts.length);
        const maxBins =
          typeof opts.maxBins === 'number' && opts.maxBins >= 1 ? Math.floor(opts.maxBins) : 1000;
        // Explicit edges are exempt: the caller built them, and maxBins guards computed counts.
        if (rule !== 'edges') {
          expect(counts.length).toBeLessThanOrEqual(maxBins);
        }
      })
    );
  });

  it('counts sum to the valid values inside the bounds, and dropped is the rest', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const {counts, dropped} = run(input, opts);
        expect(total(counts)).toBe(inBounds(input, opts).length);
        expect(total(counts) + dropped).toBe(input.length);
      })
    );
  });

  it('the first edge is at or below the minimum and the last at or above the maximum', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const {edges} = run(input, opts);
        const kept = inBounds(input, opts);
        if (kept.length > 0) {
          expect(edges[0]).toBeLessThanOrEqual(Math.min(...kept));
          expect(edges.at(-1)).toBeGreaterThanOrEqual(Math.max(...kept));
        }
      })
    );
  });

  it('every counted value satisfies its bin’s bounds under the closed side', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const {edges, counts} = run(input, opts);
        if (edges.length > 0) {
          expect(counts).toEqual(recount(inBounds(input, opts), edges, opts.closed === 'right'));
        }
      })
    );
  });

  it('equal-width bins differ in width by no more than rounding noise', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const {edges, width, rule} = run(input, opts);
        if (width === null || rule === 'edges') {
          return;
        }
        const magnitude = Math.max(Math.abs(edges[0]), Math.abs(edges.at(-1) as number));
        const noise = 16 * ulp(magnitude);
        for (let i = 1; i < edges.length; i++) {
          const step = edges[i] - edges[i - 1];
          expect(Math.abs(step - width)).toBeLessThanOrEqual(noise + 1e-12 * width);
        }
      })
    );
  });

  it('relative values sum to 1, percent to 100, and density integrates to 1', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const plain = {...opts, cumulative: false as const};
        const {edges, counts} = run(input, plain);
        if (total(counts) === 0) {
          return;
        }
        const relative = run(input, {...plain, stat: 'relative'}).values;
        const percent = run(input, {...plain, stat: 'percent'}).values;
        const density = run(input, {...plain, stat: 'density'}).values;
        // A bin narrower than 1 / Number.MAX_VALUE has a density that overflows.
        if (!density.every(Number.isFinite)) {
          expect(edges.some((edge, i) => i > 0 && 1 / (edge - edges[i - 1]) === Infinity)).toBe(
            true
          );
          return;
        }
        expect(total(relative)).toBeCloseTo(1, 9);
        expect(total(percent)).toBeCloseTo(100, 7);
        // Widths on halves: a bin can be wider than the largest double.
        const area = density.reduce(
          (sum, d, i) => sum + d * (edges[i + 1] / 2 - edges[i] / 2) * 2,
          0
        );
        expect(area).toBeCloseTo(1, 9);
      })
    );
  });

  it('cumulative values are monotonic and end at the total', () => {
    fc.assert(
      fc.property(values, options, fc.constantFrom('forward', 'reverse'), (input, opts, way) => {
        const result = run(input, {...opts, cumulative: way});
        const ordered = way === 'forward' ? result.values : [...result.values].reverse();
        for (let i = 1; i < ordered.length; i++) {
          expect(ordered[i]).toBeGreaterThanOrEqual(ordered[i - 1]);
        }
        if (total(result.counts) > 0) {
          const stat = opts.stat ?? 'count';
          const end = stat === 'count' ? total(result.counts) : stat === 'percent' ? 100 : 1;
          expect(ordered.at(-1)).toBe(end);
        }
      })
    );
  });
});
