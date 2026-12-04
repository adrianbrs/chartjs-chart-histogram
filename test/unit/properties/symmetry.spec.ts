import fc from 'fast-check';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {BinOptions} from '../../../src/core/index.js';
import {edges, options, rule, values} from './arbitraries.js';

function run(input: readonly unknown[], opts: BinOptions) {
  return computeBins(input as number[], {...opts, onWarn: () => undefined});
}

function shuffle<T>(input: readonly T[], seed: number): T[] {
  const out = [...input];
  let state = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Numbers that a power-of-two factor between 2^-8 and 2^8 scales exactly. */
const scalable = fc.oneof(
  fc.constant(0),
  fc.double({min: 1e-200, max: 1e200, noNaN: true}),
  fc.double({min: -1e200, max: -1e-200, noNaN: true}),
  fc.integer({min: -20, max: 20}).map((k) => k / 10)
);

describe('symmetries of computeBins', {timeout: 60_000}, () => {
  it('shuffling the input changes nothing', () => {
    fc.assert(
      fc.property(values, options, fc.integer(), (input, opts, seed) => {
        expect(run(shuffle(input, seed), opts)).toEqual(run(input, opts));
      })
    );
  });

  it('running twice gives the same output, and neither input nor options change', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const inputCopy = structuredClone(input);
        const optionsCopy = structuredClone(opts);
        const first = run(input, opts);
        expect(run(input, opts)).toEqual(first);
        expect(input).toEqual(inputCopy);
        expect(opts).toEqual(optionsCopy);
      })
    );
  });

  it('scaling by a power of two scales explicit edges exactly and keeps the counts', () => {
    fc.assert(
      fc.property(
        fc.array(scalable, {maxLength: 100}),
        fc.array(scalable, {minLength: 2, maxLength: 20}),
        fc.integer({min: -8, max: 8}),
        (input, bins, power) => {
          // Fewer than two distinct edges are invalid and fall back to auto.
          fc.pre(new Set(bins).size >= 2);
          const factor = 2 ** power;
          const base = run(input, {bins});
          const scaled = run(
            input.map((value) => value * factor),
            {bins: bins.map((edge) => edge * factor)}
          );
          expect(scaled.edges).toEqual(base.edges.map((edge) => edge * factor));
          expect(scaled.counts).toEqual(base.counts);
        }
      )
    );
  });

  it('scaling by a power of two scales generated edges within 1e-12', () => {
    fc.assert(
      fc.property(
        fc.array(scalable, {maxLength: 100}),
        fc.oneof(rule, fc.integer({min: 1, max: 60})),
        fc.integer({min: -8, max: 8}),
        (input, bins, power) => {
          // One distinct value gets a bin of fixed width 1, which does not scale.
          fc.pre(new Set(input).size >= 2);
          const factor = 2 ** power;
          const base = run(input, {bins});
          const scaled = run(
            input.map((value) => value * factor),
            {bins}
          );
          expect(scaled.counts.length).toBe(base.counts.length);
          expect(scaled.counts.reduce((a, b) => a + b, 0)).toBe(
            base.counts.reduce((a, b) => a + b, 0)
          );
          const magnitude = Math.max(0, ...base.edges.map(Math.abs)) * factor;
          base.edges.forEach((edge, i) => {
            expect(Math.abs(scaled.edges[i] - edge * factor)).toBeLessThanOrEqual(
              1e-12 * magnitude
            );
          });
        }
      )
    );
  });

  it('explicit edges are copied, never shared with the caller', () => {
    fc.assert(
      fc.property(values, edges, (input, bins) => {
        const result = run(input, {bins});
        expect(result.edges).not.toBe(bins);
      })
    );
  });
});
