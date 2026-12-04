import {describe, expect, it} from 'vitest';
import {bars, expectBarsOnEdges, histogram} from './helpers.js';

const stacked = {scales: {x: {stacked: true}, y: {stacked: true}}};

describe('stacking', () => {
  it('bars of a bin group stack on their shared bins', () => {
    const chart = histogram(
      [
        {data: [1, 2, 2, 3], binGroup: 'g', bins: [0, 2, 4]},
        {data: [1, 3, 3], binGroup: 'g'}
      ],
      stacked
    );
    const y = chart.scales.y;

    // Counts: A [1, 3], B [1, 2]. The axis reaches the tallest stack, 5.
    expect(y.max).toBe(5);
    for (const [i, total] of [2, 5].entries()) {
      const lower = bars(chart, 0)[i];
      const upper = bars(chart, 1)[i];
      expect(upper.x).toBe(lower.x);
      expect(upper.width).toBe(lower.width);
      expect(upper.base).toBeCloseTo(lower.y, 6);
      expect(upper.y).toBeCloseTo(y.getPixelForValue(total), 6);
    }
    expectBarsOnEdges(chart, 'x', 0);
    expectBarsOnEdges(chart, 'x', 1);
  });

  it('a hidden member leaves the others in place', () => {
    const chart = histogram(
      [
        {data: [1, 2, 2, 3], binGroup: 'g', bins: [0, 2, 4]},
        {data: [1, 3, 3], binGroup: 'g'}
      ],
      stacked
    );
    chart.hide(0);
    chart.update();

    const y = chart.scales.y;
    // Chart.js moves a base that sits on the zero line by half the grid line's width.
    expect(Math.abs(bars(chart, 1)[1].base - y.getPixelForValue(0))).toBeLessThanOrEqual(0.5);
    expect(bars(chart, 1)[1].y).toBeCloseTo(y.getPixelForValue(2), 6);
  });

  it('stacks horizontal bars along x', () => {
    const chart = histogram(
      [
        {data: [1, 2, 2, 3], binGroup: 'g', bins: [0, 2, 4]},
        {data: [1, 3, 3], binGroup: 'g'}
      ],
      {indexAxis: 'y', scales: {x: {stacked: true}, y: {stacked: true}}}
    );
    const x = chart.scales.x;

    expect(x.max).toBe(5);
    expect(bars(chart, 1)[1].base).toBeCloseTo(x.getPixelForValue(3), 6);
    expect(bars(chart, 1)[1].x).toBeCloseTo(x.getPixelForValue(5), 6);
  });
});
