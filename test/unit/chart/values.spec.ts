import {describe, expect, it} from 'vitest';
import {readValues} from '../../../src/chart/values.js';

describe('readValues', () => {
  it('passes an array of primitives on as it is', () => {
    const data = [1, '2', null, undefined, Number.NaN];
    expect(readValues(data, undefined)).toBe(data);
  });

  it('returns no values for data that is not an array', () => {
    expect(readValues(undefined, undefined)).toEqual([]);
    expect(readValues({a: 1}, undefined)).toEqual([]);
  });

  it('reads objects through y by default', () => {
    expect(readValues([{y: 1}, {x: 2}, 3], undefined)).toEqual([1, undefined, 3]);
    expect(readValues([{y: 1}], false)).toEqual([1]);
    expect(readValues([{y: 1}], {})).toEqual([1]);
  });

  it('reads objects through parsing.key, with dotted paths', () => {
    expect(readValues([{v: 1}, {v: 2}], {key: 'v'})).toEqual([1, 2]);
    expect(readValues([{a: {b: 3}}, {a: {}}], {key: 'a.b'})).toEqual([3, undefined]);
  });

  it('reads the second element of [x, y] pairs and drops other arrays', () => {
    expect(readValues([[0, 5], [1], [1, 2, 3]], undefined)).toEqual([5, undefined, undefined]);
  });

  it('passes primitives on next to objects', () => {
    expect(readValues([1, {y: 2}, 'x'], undefined)).toEqual([1, 2, 'x']);
  });
});
