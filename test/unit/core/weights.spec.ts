import {describe, expect, it, vi} from 'vitest';
import type {BinCountContext} from '../../../src/core/index.js';
import {bin} from '../helpers.js';

describe('weights', () => {
  it('a bin holds the sum of the weights of its values', () => {
    const result = bin([1, 2, 3, 4], {bins: [0, 2, 4], weights: [0.5, 1.5, 2, 4]});
    expect(result.counts).toEqual([0.5, 7.5]);
    expect(result.values).toEqual([0.5, 7.5]);
    expect(result.dropped).toBe(0);
    expect(result.warnings).toEqual([]);
  });

  it('weights equal bins too', () => {
    const result = bin([0, 1, 2, 3, 4], {bins: 2, weights: [1, 2, 3, 4, 5]});
    expect(result.edges).toEqual([0, 2, 4]);
    expect(result.counts).toEqual([3, 12]);
  });

  it('accepts numeric strings as weights', () => {
    expect(bin([1, 3], {bins: [0, 2, 4], weights: ['2', '0.5']}).counts).toEqual([2, 0.5]);
  });

  it('a value of weight 0 counts nothing but takes part in the extent', () => {
    const result = bin([0, 10], {bins: 2, weights: [1, 0]});
    expect(result.edges).toEqual([0, 5, 10]);
    expect(result.counts).toEqual([1, 0]);
    expect(result.dropped).toBe(0);
  });

  it('drops values whose weight is missing, not finite or negative, with one warning', () => {
    const result = bin([1, 2, 3, 4, 5, 6], {
      bins: [0, 10],
      weights: [1, -1, NaN, Infinity, null]
    });
    expect(result.counts).toEqual([1]);
    expect(result.dropped).toBe(5);
    expect(result.warnings).toEqual(['invalid-weights']);
  });

  it('an invalid value does not raise the weights warning', () => {
    const result = bin([1, null, 'x'], {bins: [0, 2], weights: [1]});
    expect(result.counts).toEqual([1]);
    expect(result.dropped).toBe(2);
    expect(result.warnings).toEqual([]);
  });

  it('weights that are not an array warn and are ignored', () => {
    for (const weights of [3, 'abc', null, {}]) {
      const result = bin([1, 2, 3], {bins: [0, 4], weights: weights as never});
      expect(result.counts).toEqual([3]);
      expect(result.warnings).toEqual(['invalid-weights']);
    }
  });

  it('accepts typed arrays', () => {
    const result = bin([1, 3], {bins: [0, 2, 4], weights: Float64Array.from([0.25, 4])});
    expect(result.counts).toEqual([0.25, 4]);
  });

  it('statistics use the total weight', () => {
    const options = {bins: [0, 1, 3], weights: [1, 3, 4]};
    const values = [0.5, 1.5, 2.5];
    expect(bin(values, {...options, stat: 'relative'}).values).toEqual([0.125, 0.875]);
    expect(bin(values, {...options, stat: 'percent'}).values).toEqual([12.5, 87.5]);
    expect(bin(values, {...options, stat: 'density'}).values).toEqual([0.125, 0.4375]);
  });

  it('cumulative totals end exactly at 1 and 100 with fractional weights', () => {
    const values = [0.5, 1.5, 2.5];
    const weights = [0.1, 0.2, 0.3];
    for (const cumulative of ['forward', 'reverse'] as const) {
      const relative = bin(values, {bins: [0, 1, 2, 3], weights, stat: 'relative', cumulative});
      const percent = bin(values, {bins: [0, 1, 2, 3], weights, stat: 'percent', cumulative});
      const end = cumulative === 'forward' ? 2 : 0;
      expect(relative.values[end]).toBe(1);
      expect(percent.values[end]).toBe(100);
    }
  });

  it('all weights 0 give values of 0', () => {
    const result = bin([1, 2], {bins: [0, 4], weights: [0, 0], stat: 'percent'});
    expect(result.counts).toEqual([0]);
    expect(result.values).toEqual([0]);
  });

  it('rules see the values without their weights', () => {
    const values = Array.from({length: 100}, (_, i) => i);
    const weights = values.map((_, i) => (i < 50 ? 100 : 0));
    const plain = bin(values, {bins: 'sturges'});
    const weighted = bin(values, {bins: 'sturges', weights});
    expect(weighted.edges).toEqual(plain.edges);
    expect(weighted.rule).toBe('sturges');
  });

  it('a bins function sees the values without their weights', () => {
    const count = vi.fn((context: BinCountContext) => context.count);
    bin([1, 2, 3], {bins: count, weights: [5, 5, 5]});
    expect(count.mock.calls[0][0].count).toBe(3);
  });

  it('weights follow the values through binStart and domain bounds', () => {
    const result = bin([1, 2, 3, 4], {binStart: 2, binWidth: 1, weights: [100, 1, 2, 3]});
    expect(result.edges).toEqual([2, 3, 4, 5]);
    expect(result.counts).toEqual([1, 2, 3]);
    expect(result.dropped).toBe(1);
    expect(bin([1, 2, 3, 4], {domain: [1, 2], bins: 1, weights: [1, 2, 3, 4]}).counts).toEqual([3]);
  });
});

describe('rule aliases', () => {
  const values = Array.from({length: 200}, (_, i) => (i * 37) % 101);

  it.each([
    ['square-root', 'sqrt'],
    ['freedman-diaconis', 'fd']
  ] as const)('%s is %s', (alias, rule) => {
    const aliased = bin(values, {bins: alias});
    const short = bin(values, {bins: rule});
    expect(aliased.edges).toEqual(short.edges);
    expect(aliased.counts).toEqual(short.counts);
    expect(aliased.rule).toBe(rule);
    expect(aliased.warnings).toEqual([]);
  });
});
