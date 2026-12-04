import {describe, expect, it} from 'vitest';
import {sanitize, toNumber} from '../../../src/core/sanitize.js';

describe('toNumber', () => {
  it.each([
    [3, 3],
    [-2.5, -2.5],
    ['42', 42],
    [' 4 ', 4],
    ['1e3', 1000],
    ['-0.5', -0.5]
  ])('reads %o as %o', (input, output) => {
    expect(toNumber(input)).toBe(output);
  });

  it('reads -0 as 0', () => {
    expect(Object.is(toNumber(-0), 0)).toBe(true);
    expect(Object.is(toNumber('-0'), 0)).toBe(true);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['a word', 'abc'],
    ['an empty string', ''],
    ['a blank string', '   '],
    ['a string that overflows', '1e400'],
    ['a boolean', true],
    ['an object', {y: 3}],
    ['an array', [3]],
    ['a bigint', 3n],
    ['a Number object', Object(3) as unknown]
  ])('rejects %s', (_, input) => {
    expect(toNumber(input)).toBeNaN();
  });
});

describe('sanitize', () => {
  it('keeps every valid value, in order', () => {
    const {data, dropped} = sanitize([3, 1, 2], -Infinity, Infinity);
    expect([...data]).toEqual([3, 1, 2]);
    expect(dropped).toBe(0);
  });

  it('drops each kind of invalid entry, alone and mixed', () => {
    for (const invalid of [null, undefined, NaN, Infinity, -Infinity, 'abc', '', {}, true]) {
      expect(sanitize([invalid], -Infinity, Infinity).dropped).toBe(1);
    }
    const {data, dropped} = sanitize(
      [1, null, NaN, undefined, '2', 'abc', '', Infinity, -Infinity, 3, ' 4 ', 5.5],
      -Infinity,
      Infinity
    );
    expect([...data]).toEqual([1, 2, 3, 4, 5.5]);
    expect(dropped).toBe(7);
  });

  it('drops the holes of a sparse array', () => {
    // eslint-disable-next-line no-sparse-arrays
    const sparse = [1, , 3, , 5];
    const {data, dropped} = sanitize(sparse, -Infinity, Infinity);
    expect([...data]).toEqual([1, 3, 5]);
    expect(dropped).toBe(2);
  });

  it('accepts array-likes and typed arrays', () => {
    expect([...sanitize({length: 2, 0: 4, 1: 5}, -Infinity, Infinity).data]).toEqual([4, 5]);
    expect([...sanitize(new Float32Array([1, 2]), -Infinity, Infinity).data]).toEqual([1, 2]);
  });

  it('keeps values on the bounds and drops values outside them', () => {
    const {data, dropped} = sanitize([-1, 0, 5, 10, 11], 0, 10);
    expect([...data]).toEqual([0, 5, 10]);
    expect(dropped).toBe(2);
  });

  it('returns an empty array when nothing is valid', () => {
    const {data, dropped} = sanitize([null, NaN], -Infinity, Infinity);
    expect(data).toHaveLength(0);
    expect(dropped).toBe(2);
  });

  it('does not change its input', () => {
    const values = [3, null, '2', NaN];
    const copy = [...values];
    sanitize(values, 0, 2);
    expect(values).toEqual(copy);
  });
});
