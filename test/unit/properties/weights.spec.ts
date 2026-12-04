import fc from 'fast-check';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {BinOptions, BinResult} from '../../../src/core/index.js';
import {options, values} from './arbitraries.js';

function run(input: readonly unknown[], opts: BinOptions): BinResult {
  return computeBins(input as number[], {...opts, onWarn: () => undefined});
}

/** Input values with one weight each. */
const weighted = (weight: fc.Arbitrary<number>) =>
  values.chain((input) =>
    fc.tuple(
      fc.constant(input),
      fc.array(weight, {minLength: input.length, maxLength: input.length})
    )
  );

describe('properties of weights', () => {
  it('integer weights give the same result as repeating each value', () => {
    fc.assert(
      fc.property(weighted(fc.integer({min: 1, max: 3})), options, ([input, weights], opts) => {
        // Rules see the values without weights, so the repeated input would get other
        // edges. Both runs use the edges of the plain input instead; explicit edges also
        // set the bounds, so both runs keep the same values.
        const {edges} = run(input, opts);
        fc.pre(edges.length > 1);
        const repeated = input.flatMap((value, i) => Array<unknown>(weights[i]).fill(value));
        const a = run(input, {...opts, bins: edges, weights});
        const b = run(repeated, {...opts, bins: edges});
        expect(a.edges).toEqual(b.edges);
        expect(a.counts).toEqual(b.counts);
        expect(a.values).toEqual(b.values);
      })
    );
  });

  it('weights of 1 give the same result as no weights', () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const weights = input.map(() => 1);
        expect(run(input, {...opts, weights})).toEqual(run(input, opts));
      })
    );
  });

  it('scaling every weight by a power of two scales the counts, not the statistics', () => {
    const c = fc.constantFrom(0.25, 0.5, 2, 8);
    fc.assert(
      fc.property(
        weighted(fc.integer({min: 0, max: 5})),
        options,
        c,
        ([input, weights], opts, k) => {
          const base = run(input, {...opts, stat: 'count', cumulative: false, weights});
          const scaled = run(input, {
            ...opts,
            stat: 'count',
            cumulative: false,
            weights: weights.map((w) => w * k)
          });
          expect(scaled.edges).toEqual(base.edges);
          expect(scaled.counts).toEqual(base.counts.map((count) => count * k));
          for (const stat of ['relative', 'percent', 'density'] as const) {
            const a = run(input, {...opts, stat, weights}).values;
            const b = run(input, {...opts, stat, weights: weights.map((w) => w * k)}).values;
            expect(b).toEqual(a);
          }
        }
      )
    );
  });
});
