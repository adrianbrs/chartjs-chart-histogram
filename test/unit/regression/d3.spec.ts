import {describe, expect, it} from 'vitest';
import {bin, expectEdges, issue, issueValues, sum} from '../helpers.js';

// d3-array issues whose lesson is in the binning itself. Data and expectations come from
// test/data/issues/d3-<number>.json.
describe('d3 regressions', () => {
  it('d3-245 explicit edges are not replaced by the data extent', () => {
    const values = issueValues('d3-245');
    expect(bin(values, {bins: [1, 2]})).toMatchObject({edges: [1, 2], counts: [1]});
    // [1, 2] is also what the single-value rule gives for 1.5; [1, 3] tells them apart.
    expect(bin(values, {bins: [1, 3]})).toMatchObject({edges: [1, 3], counts: [1]});
  });

  it('d3-263 the caller’s edges and values are never changed', () => {
    const values = issueValues('d3-263');
    const edges = issue('d3-263').options?.bins as number[];
    const result = bin(values, {bins: edges});
    expect(result.edges).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.counts).toEqual([0, 1, 1, 1, 0]);
    expect(result.warnings).toEqual(['duplicate-edges']);
    expect(edges).toEqual([5, 0, 2, 2, 1, 3, 4]);
    expect(values).toEqual([3.5, 1.5, 2]);
  });

  it('d3-282 values on the outer edges of 702 bins', () => {
    const edges = issue('d3-282').options?.bins as number[];
    const result = bin(issueValues('d3-282'), {bins: edges});
    expect(result.edges).toHaveLength(703);
    expect(result.counts[0]).toBe(1);
    expect(result.counts[701]).toBe(1);
    expect(sum(result.counts)).toBe(2);
  });

  it('d3-292 one bin over a mixed-sign range', () => {
    expect(bin(issueValues('d3-292'), {bins: 1})).toMatchObject({
      edges: [-1.4, 5.6],
      counts: [2]
    });
    const scott = bin([-1, 5], {bins: 'scott'});
    expect(scott.edges.every(Number.isFinite)).toBe(true);
    expect(sum(scott.counts)).toBe(2);
    expect(bin([-0.1, 0.2], {bins: 1})).toMatchObject({edges: [-0.1, 0.2], counts: [2]});
  });

  it('d3-294 hundredths without representation noise', () => {
    const values = issueValues('d3-294');
    const edges = issue('d3-294').options?.bins as number[];
    expect(bin(values, {bins: edges})).toMatchObject({edges, counts: [1, 0, 0, 0, 0, 0, 0, 1]});
    expect(bin(values, {bins: 7})).toMatchObject({
      edges: [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07],
      counts: [1, 0, 0, 0, 0, 0, 1]
    });
    // 0.07 / 0.01 is 7.000000000000001: 8 bins, the maximum alone in the last one.
    expect(bin(values, {binWidth: 0.01})).toMatchObject({
      edges: [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08],
      counts: [1, 0, 0, 0, 0, 0, 0, 1]
    });
    // Second case: 1.1 / 0.02 is exactly 55.
    const second = bin([0, 1.1], {binWidth: 0.02});
    expect(second.counts).toHaveLength(56);
    expect(second.counts[0]).toBe(1);
    expect(second.counts[55]).toBe(1);
    expect(second.edges[55]).toBe(1.1);
  });

  it('d3-295 a value beside a threshold uses the stored edges', () => {
    const result = bin(issueValues('d3-295'), {domain: [0, 1], bins: 10});
    expect(result.edges).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
    expect(result.counts).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
    // (1.9999999999999998 + 10) / 2 is exactly 6 in doubles; the value belongs to [0, 2).
    const second = bin([1.9999999999999998], {domain: [-10, 10], bins: 10});
    expect(second.edges).toEqual([-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10]);
    expect(second.counts[5]).toBe(1);
  });

  it('d3-46 a count is exact', () => {
    const result = bin(issueValues('d3-46'), {bins: 5});
    expectEdges(result.edges, [1, 1.74, 2.48, 3.22, 3.96, 4.7], {exactEnds: true});
    expect(result.counts).toEqual([1, 1, 1, 0, 2]);
  });

  it('d3-54 the maximum gets its own bin with a fixed width', () => {
    const values = issueValues('d3-54');
    const result = bin(values, {binWidth: 1});
    expect(result.counts).toEqual(Array<number>(100).fill(1));
    expect(result.edges.at(-1)).toBe(100);
    const literal = bin(values, {bins: Array.from({length: 100}, (_, i) => i)});
    expect(literal.counts).toEqual([...Array<number>(98).fill(1), 2]);
  });

  it('d3-66 equal bins over a skewed range', () => {
    const result = bin(issueValues('d3-66'), {bins: 'sturges'});
    expectEdges(
      result.edges,
      Array.from({length: 8}, (_, i) => 1 + (i * 237) / 7),
      {exactEnds: true}
    );
    expect(result.counts).toEqual([49, 3, 3, 0, 0, 0, 1]);
  });

  it('d3-134 timestamps bin on explicit calendar edges', () => {
    const values = issueValues('d3-134');
    const edges = issue('d3-134').options?.bins as number[];
    const result = bin(values, {bins: edges});
    expect(result.edges).toEqual([
      Date.UTC(2016, 0, 1),
      Date.UTC(2016, 3, 1),
      Date.UTC(2016, 6, 1),
      Date.UTC(2016, 9, 1),
      Date.UTC(2017, 0, 1)
    ]);
    // December 1 is in the last bin, which holds its upper edge.
    expect(result.counts).toEqual([3, 3, 3, 3]);
    expect(result.width).toBeNull();
  });

  // Date objects as values and edges, and calendar edges from a time scale.
  it.todo('d3-134 Date objects as values and edges');
});
