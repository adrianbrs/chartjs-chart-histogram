import {describe, expect, it, vi} from 'vitest';
import {bin, expectEdges, issue, issueValues, sum} from '../helpers.js';

// Highcharts issues whose lesson is in the binning itself. Data and expectations come from
// test/data/issues/hc-<number>.json.
describe('Highcharts regressions', () => {
  it('hc-12077 long decimals: one value gives one bin, quickly', () => {
    const values = issueValues('hc-12077');
    expect(bin(values, {bins: 'sqrt'})).toMatchObject({
      edges: [6.143856189774725, 7.143856189774725],
      counts: [1]
    });
    const copies = Array<unknown>(10_000).fill(values[0]);
    expect(bin(copies, {bins: 'sqrt'}).counts).toEqual([10_000]);
  });

  it('hc-7438 thin-line bars: every bin spans its full width', () => {
    const result = bin(issueValues('hc-7438'), {bins: 'sqrt'});
    expectEdges(
      result.edges,
      [-0.0646459395754, -0.035965138420366666, -0.0072843372653333335, 0.0213964638897],
      {exactEnds: true}
    );
    expect(result.counts).toEqual([1, 0, 6]);
  });

  it('hc-14425 non-terminating width: 7 bins, the last edge exactly 21', () => {
    const result = bin(issueValues('hc-14425'), {bins: 'sqrt'});
    expectEdges(
      result.edges,
      [
        20, 20.142857142857142, 20.285714285714285, 20.428571428571427, 20.571428571428573,
        20.714285714285715, 20.857142857142858, 21
      ],
      {exactEnds: true}
    );
    expect(result.counts).toEqual([34, 0, 0, 0, 0, 0, 4]);
  });

  it('hc-8519 missing bar: values on an inner edge start the next bin', () => {
    const result = bin(issueValues('hc-8519'), {bins: 'sqrt'});
    expect(result.edges).toEqual([2.9, 3.15, 3.4, 3.65, 3.9]);
    expect(result.counts).toEqual([4, 1, 5, 2]);
  });

  it('hc-8554 the last bin includes the maximum', () => {
    const values = issueValues('hc-8554');
    expect(bin(values, {bins: 5})).toMatchObject({
      edges: [39, 43.2, 47.4, 51.6, 55.8, 60],
      counts: [1, 0, 1, 0, 1]
    });
    const ten = bin(values, {bins: 10});
    expect(ten.edges.at(-1)).toBe(60);
    expect(ten.counts).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('hc-13069 negative values: -57 on an inner edge belongs to the bin it starts', () => {
    const result = bin(issueValues('hc-13069'), {bins: 'sqrt'});
    expectEdges(
      result.edges,
      [
        -104, -88.33333333333333, -72.66666666666667, -57, -41.333333333333336, -25.66666666666667,
        -10
      ],
      {exactEnds: true}
    );
    expect(result.edges[3]).toBe(-57);
    expect(result.counts).toEqual([1, 3, 7, 10, 9, 5]);
  });

  it('hc-22553 count-driven bins all keep the same width', () => {
    const result = bin(issueValues('hc-22553'), {bins: 'sqrt'});
    expectEdges(result.edges, [-18, 15.333333333333336, 48.66666666666667, 82], {exactEnds: true});
    expect(result.counts).toEqual([4, 0, 1]);
    const widths = result.edges.slice(1).map((edge, i) => edge - result.edges[i]);
    for (const width of widths) {
      expect(width).toBeCloseTo(100 / 3, 12);
    }
  });

  it('hc-23431 a fixed width keeps the maximum off the last edge', () => {
    expect(bin(issueValues('hc-23431'), {binWidth: 1})).toMatchObject({
      edges: [6, 7, 8, 9, 10],
      counts: [1, 1, 1, 1]
    });
  });

  it('hc-11241 closed side', () => {
    const values = issueValues('hc-11241');
    expect(bin(values, {bins: 2, closed: 'right'})).toMatchObject({
      edges: [0, 2, 4],
      counts: [3, 2]
    });
    expect(bin(values, {bins: 2})).toMatchObject({edges: [0, 2, 4], counts: [2, 3]});
    expect(bin(values, {binWidth: 2})).toMatchObject({edges: [0, 2, 4, 6], counts: [2, 2, 1]});
  });

  it('hc-22600 a null is dropped before the rule counts n', () => {
    const result = bin(issueValues('hc-22600'), {bins: 'sqrt'});
    expect(result).toMatchObject({edges: [-3, -2, -1], counts: [1, 2], dropped: 1});
  });

  it('hc-7457 a bins function is called once and its count is used', () => {
    expect(issue('hc-7457').options).toEqual({bins: '() => 5'});
    const bins = vi.fn(() => 5);
    const result = bin(issueValues('hc-7457'), {bins});
    expect(bins).toHaveBeenCalledOnce();
    expectEdges(result.edges, [2, 2.48, 2.96, 3.44, 3.92, 4.4], {exactEnds: true});
    expect(result.counts).toEqual([11, 46, 68, 21, 4]);
  });

  it('hc-12759 binWidth wins over a count', () => {
    const values = issueValues('hc-12759');
    expect(bin(values, {binWidth: 20})).toMatchObject({edges: [2, 22], counts: [150]});
    expect(bin(values, {binWidth: 20, bins: 2})).toMatchObject({edges: [2, 22], counts: [150]});
    expect(bin(values, {bins: 2})).toMatchObject({edges: [2, 3.2, 4.4], counts: [94, 56]});
    const half = bin(values, {binWidth: 0.5});
    expect(half.edges).toEqual([2, 2.5, 3, 3.5, 4, 4.5]);
    expect(half.counts).toEqual([11, 46, 68, 21, 4]);
    expect(sum(half.counts)).toBe(150);
  });
});
