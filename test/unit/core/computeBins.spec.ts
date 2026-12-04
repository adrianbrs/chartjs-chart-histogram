import {describe, expect, it, vi} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {BinCountContext, BinOptions} from '../../../src/core/index.js';
import {bin} from '../helpers.js';

const DATA = [1, 2, 2, 3, 3, 3, 4, 4, 5, 9];

describe('computeBins', () => {
  describe('result', () => {
    it('has the documented shape', () => {
      const result = computeBins(DATA);
      expect(Object.keys(result).sort()).toEqual([
        'counts',
        'dropped',
        'edges',
        'rule',
        'values',
        'width'
      ]);
      expect(result.edges).toHaveLength(result.counts.length + 1);
      expect(result.values).toHaveLength(result.counts.length);
    });

    it('uses auto by default', () => {
      const result = bin(DATA);
      expect(result.rule).toBe('auto');
      expect(result.warnings).toEqual([]);
    });

    it('reports the common width, or null for unequal edges', () => {
      expect(bin(DATA, {bins: 4}).width).toBe(2);
      expect(bin(DATA, {binWidth: 3}).width).toBe(3);
      expect(bin(DATA, {bins: [0, 5, 10]}).width).toBe(5);
      // 0.3 - 0.2 is 0.09999999999999998: rounding noise, not a different width.
      expect(bin([0.05, 0.25], {bins: [0, 0.1, 0.2, 0.3]}).width).toBe(0.1);
      expect(bin(DATA, {bins: [0, 1, 3, 10]}).width).toBeNull();
    });

    it('reports how many entries are in no bin', () => {
      expect(bin([1, null, 'x', 5, 50], {domain: [0, 10]}).dropped).toBe(3);
      expect(bin([1, 2, 3], {bins: [1.5, 2.5]}).dropped).toBe(2);
    });

    it('returns no bins for empty input', () => {
      expect(computeBins([])).toEqual({
        edges: [],
        counts: [],
        values: [],
        width: null,
        rule: 'auto',
        dropped: 0
      });
      expect(bin([null, NaN], {bins: 'sqrt'})).toMatchObject({edges: [], rule: 'sqrt', dropped: 2});
      expect(bin([], {binWidth: 1}).rule).toBe('width');
      expect(bin([], {bins: [0, 1]}).rule).toBe('edges');
    });
  });

  describe('precedence', () => {
    it('edges win over binWidth and a count', () => {
      const result = bin(DATA, {bins: [0, 5, 10], binWidth: 1});
      expect(result.edges).toEqual([0, 5, 10]);
      expect(result.rule).toBe('edges');
      expect(result.warnings).toEqual([]);
    });

    it('edges set the bounds and win over domain and binStart', () => {
      const result = bin(DATA, {bins: [2, 4], domain: [0, 100], binStart: 0});
      expect(result.edges).toEqual([2, 4]);
      expect(result.counts).toEqual([7]);
      expect(result.dropped).toBe(3);
    });

    it('binWidth wins over a count, a rule and a function', () => {
      const bins = vi.fn(() => 3);
      for (const option of [3, 'sturges' as const, bins]) {
        const result = bin(DATA, {bins: option, binWidth: 2});
        expect(result.rule).toBe('width');
        expect(result.edges).toEqual([1, 3, 5, 7, 9, 11]);
      }
      expect(bins).not.toHaveBeenCalled();
    });

    it('an invalid binWidth warns and lets bins apply', () => {
      const result = bin(DATA, {bins: 3, binWidth: 0});
      expect(result.warnings).toEqual(['invalid-bin-width']);
      expect(result.rule).toBe('count');
      expect(result.counts).toHaveLength(3);
    });

    it('invalid edges warn and fall through to binWidth when given', () => {
      const result = bin(DATA, {bins: [1], binWidth: 4});
      expect(result.warnings).toEqual(['invalid-edges']);
      expect(result.rule).toBe('width');
    });
  });

  describe('bins', () => {
    it('rounds a fractional count up', () => {
      expect(bin(DATA, {bins: 2.1}).counts).toHaveLength(3);
    });

    it('reports the rule actually used', () => {
      expect(bin(DATA, {bins: 'sqrt'}).rule).toBe('sqrt');
      expect(bin([1, 5], {bins: 'doane'}).rule).toBe('sturges');
    });

    it('calls a function once with the valid values and their extent', () => {
      const contexts: BinCountContext[] = [];
      const result = bin([3, null, 1, 'x', 2], {
        bins: (context) => {
          contexts.push({...context, values: context.values.slice()});
          return 2;
        }
      });
      expect(contexts).toHaveLength(1);
      expect([...(contexts[0]?.values ?? [])]).toEqual([3, 1, 2]);
      expect(contexts[0]).toMatchObject({count: 3, min: 1, max: 3});
      expect(result.rule).toBe('custom');
      expect(result.counts).toEqual([1, 2]);
    });

    it('does not call a function for empty input', () => {
      const bins = vi.fn(() => 2);
      expect(bin([null], {bins}).rule).toBe('custom');
      expect(bins).not.toHaveBeenCalled();
    });
  });

  describe('every invalid option warns once and falls back', () => {
    const cases: [string, BinOptions, string, Partial<ReturnType<typeof bin>>][] = [
      ['bins 0', {bins: 0}, 'invalid-bins', {rule: 'auto'}],
      ['bins -3', {bins: -3}, 'invalid-bins', {rule: 'auto'}],
      ['bins NaN', {bins: NaN}, 'invalid-bins', {rule: 'auto'}],
      ['bins Infinity', {bins: Infinity}, 'invalid-bins', {rule: 'auto'}],
      ['bins of the wrong type', {bins: true as never}, 'invalid-bins', {rule: 'auto'}],
      ['an unknown rule', {bins: 'square-root' as never}, 'invalid-bins', {rule: 'auto'}],
      ['binWidth negative', {binWidth: -1}, 'invalid-bin-width', {rule: 'auto'}],
      ['binWidth Infinity', {binWidth: Infinity}, 'invalid-bin-width', {rule: 'auto'}],
      ['binWidth a string', {binWidth: '2' as never}, 'invalid-bin-width', {rule: 'auto'}],
      ['edges with NaN', {bins: [0, NaN, 2]}, 'invalid-edges', {rule: 'auto'}],
      ['one edge', {bins: [3]}, 'invalid-edges', {rule: 'auto'}],
      ['repeated edges', {bins: [0, 5, 5, 10]}, 'duplicate-edges', {edges: [0, 5, 10]}],
      ['a function that returns 0', {bins: () => 0}, 'callback-failed', {rule: 'auto'}],
      ['a function that returns NaN', {bins: () => NaN}, 'callback-failed', {rule: 'auto'}],
      ['a function that returns -2', {bins: () => -2}, 'callback-failed', {rule: 'auto'}],
      [
        'a function that returns a string',
        {bins: () => '5' as never},
        'callback-failed',
        {rule: 'auto'}
      ],
      [
        'a function that throws',
        {
          bins: () => {
            throw new Error('boom');
          }
        },
        'callback-failed',
        {rule: 'auto'}
      ],
      ['a count above maxBins', {bins: 50, maxBins: 20}, 'max-bins', {}],
      ['a reversed domain', {domain: [10, 0]}, 'domain-swapped', {}],
      ['closed', {closed: 'both' as never}, 'invalid-option', {}],
      ['stat', {stat: 'sum' as never}, 'invalid-option', {}],
      ['cumulative', {cumulative: true as never}, 'invalid-option', {}],
      ['maxBins 0', {maxBins: 0}, 'invalid-option', {}],
      ['maxBins Infinity', {maxBins: Infinity}, 'invalid-option', {}],
      ['binStart NaN', {binStart: NaN}, 'invalid-option', {}],
      ['domain of one number', {domain: [1] as never}, 'invalid-option', {}],
      ['domain with Infinity', {domain: [0, Infinity]}, 'invalid-option', {}]
    ];

    it.each(cases)('%s', (_, options, code, expected) => {
      const result = bin(DATA, options);
      expect(result.warnings).toEqual([code]);
      expect(result).toMatchObject(expected);
      expect(result.counts.reduce((a, b) => a + b, 0) + result.dropped).toBe(DATA.length);
    });

    it('falls back to the defaults', () => {
      const result = bin([0, 1, 2, 3], {
        bins: [0, 1, 2, 3],
        closed: 'both' as never,
        stat: 'sum' as never,
        cumulative: true as never
      });
      expect(result.counts).toEqual([1, 1, 2]);
      expect(result.values).toEqual([1, 1, 2]);
    });

    it('caps at 1000 bins when maxBins is invalid', () => {
      const result = bin([0, 1], {bins: 5000, maxBins: -1});
      expect(result.warnings).toEqual(['invalid-option', 'max-bins']);
      expect(result.counts).toHaveLength(1000);
    });

    it('floors a fractional maxBins', () => {
      expect(bin([0, 1], {bins: 50, maxBins: 9.9}).counts).toHaveLength(9);
    });

    it('describes the bad value in the message', () => {
      const messages: string[] = [];
      computeBins(DATA, {
        bins: [1, 'x'] as unknown as number[],
        onWarn: (_, message) => messages.push(message)
      });
      computeBins(DATA, {
        bins: () => {
          throw new Error('boom');
        },
        onWarn: (_, message) => messages.push(message)
      });
      computeBins(DATA, {bins: {} as never, onWarn: (_, message) => messages.push(message)});
      computeBins(DATA, {
        bins: (() => 0) as never,
        binWidth: (() => 1) as never,
        onWarn: (_, message) => messages.push(message)
      });
      expect(messages[1]).toContain('boom');
      expect(messages[2]).toContain('[object Object]');
      expect(messages[3]).toContain('a function');
    });
  });

  it('writes to console.warn when no callback is given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    computeBins(DATA, {bins: 0});
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toMatch(/^chartjs-chart-histogram: .*\(invalid-bins\)$/);
  });

  it('does not change its input or its options', () => {
    const values = [3, null, 1];
    const edges = [5, 0, 2, 2];
    const domain = [0, 10] as const;
    const options: BinOptions = {bins: edges, domain, onWarn: () => undefined};
    const copy = {...options};
    computeBins(values, options);
    expect(values).toEqual([3, null, 1]);
    expect(edges).toEqual([5, 0, 2, 2]);
    expect(options).toEqual(copy);
  });

  it('gives the same result twice', () => {
    expect(computeBins(DATA, {bins: 'fd'})).toEqual(computeBins(DATA, {bins: 'fd'}));
  });
});
