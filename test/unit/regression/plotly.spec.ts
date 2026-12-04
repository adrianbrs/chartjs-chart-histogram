import {describe, expect, it} from 'vitest';
import {bin, issueValues, sum} from '../helpers.js';

// Plotly issues whose lesson is in the binning itself. Data and expectations come from
// test/data/issues/plotly-<number>.json.
describe('Plotly regressions', () => {
  it('plotly-1229 explicit edges are kept as given', () => {
    expect(bin(issueValues('plotly-1229'), {bins: [0, 20000, 40000]})).toMatchObject({
      edges: [0, 20000, 40000],
      counts: [0, 1]
    });
  });

  it('plotly-6556 the last bin includes its upper edge', () => {
    const values = issueValues('plotly-6556');
    expect(bin(values, {bins: [0, 10, 20]})).toMatchObject({counts: [2, 4]});
    expect(bin(values, {bins: [0, 20]})).toMatchObject({counts: [6]});
    expect(bin(values, {bins: 1})).toMatchObject({edges: [1, 20], counts: [6]});
  });

  it('plotly-1682 a width that needs too many bins never drops a value', () => {
    const values = issueValues('plotly-1682');
    const capped = bin(values, {binStart: 0, binWidth: 0.001});
    expect(capped.warnings).toEqual(['max-bins']);
    expect(capped.counts).toHaveLength(1000);
    expect(sum(capped.counts)).toBe(10);
    const full = bin(values, {binStart: 0, binWidth: 0.001, maxBins: 10_000});
    expect(full.counts).toHaveLength(9001);
    full.counts.forEach((count, i) => {
      expect(count, `bin ${String(i)}`).toBe(i % 1000 === 0 ? 1 : 0);
    });
  });

  it('plotly-2393 two values give two bars', () => {
    const values = issueValues('plotly-2393');
    const result = bin(values);
    expect(sum(result.counts)).toBe(2);
    expect(result.edges[0]).toBe(1);
    expect(result.edges.at(-1)).toBe(4);
    expect(result.counts[0]).toBe(1);
    expect(result.counts.at(-1)).toBe(1);
    expect(bin(values, {bins: 2})).toMatchObject({edges: [1, 2.5, 4], counts: [1, 1]});
  });

  it('plotly-614 a numeric count is exact', () => {
    const result = bin(issueValues('plotly-614'), {bins: 20});
    expect(result.edges).toEqual(Array.from({length: 21}, (_, i) => i));
    expect(result.counts).toEqual([...Array<number>(19).fill(1), 2]);
  });
});
