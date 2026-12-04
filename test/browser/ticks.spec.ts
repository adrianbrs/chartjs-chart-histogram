import type {Scale} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {BinEdgeTicksPlugin, binEdgeTicks} from '../../src/index.js';
import {bins, histogram, thousand} from './helpers.js';

function tickValues(scale: Scale): number[] {
  return scale.ticks.map((tick) => tick.value);
}

const show = {x: {display: true}, y: {display: true}};

describe('binEdgeTicks', () => {
  it('puts the ticks on the bin edges', () => {
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
      scales: {...show, x: {afterBuildTicks: binEdgeTicks}}
    });

    expect(tickValues(chart.scales.x)).toEqual([0, 1, 2, 5, 10]);
    expect(chart.scales.x.ticks.map((tick) => tick.label)).toEqual(['0', '1', '2', '5', '10']);
  });

  it('ends on the last edge, not on a rounder number', () => {
    const chart = histogram([{data: thousand, bins: 9}], {
      scales: {...show, x: {afterBuildTicks: binEdgeTicks}}
    });
    const {edges} = bins(chart);

    expect(edges[edges.length - 1]).toBe(9.99);
    expect(tickValues(chart.scales.x)).toEqual(edges);
    expect(tickValues(chart.scales.x).at(-1)).toBe(9.99);
  });

  it('leaves out edges outside the axis range', () => {
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
      scales: {...show, x: {min: 1.5, max: 6, afterBuildTicks: binEdgeTicks}}
    });

    expect(tickValues(chart.scales.x)).toEqual([2, 5]);
  });

  it('follows horizontal bars on the y axis', () => {
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
      indexAxis: 'y',
      scales: {...show, y: {afterBuildTicks: binEdgeTicks}}
    });

    expect(tickValues(chart.scales.y)).toEqual([0, 1, 2, 5, 10]);
  });

  it('leaves a scale that no histogram uses as its index axis alone', () => {
    const plain = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {scales: show});
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {
      scales: {...show, y: {afterBuildTicks: binEdgeTicks}}
    });

    expect(tickValues(chart.scales.y)).toEqual(tickValues(plain.scales.y));
  });

  it('takes the edges of the first visible histogram', () => {
    const chart = histogram(
      [
        {data: thousand, bins: [0, 5, 10], hidden: true},
        {data: thousand, bins: [0, 2.5, 10]}
      ],
      {scales: {...show, x: {afterBuildTicks: binEdgeTicks}}}
    );

    expect(tickValues(chart.scales.x)).toEqual([0, 2.5, 10]);
  });
});

describe('BinEdgeTicksPlugin', () => {
  it('puts the ticks of the listed scales on the bin edges', () => {
    const chart = histogram(
      [{data: thousand, bins: [0, 1, 2, 5, 10]}],
      {scales: show, plugins: {binEdgeTicks: {scales: ['x']}}},
      undefined,
      [BinEdgeTicksPlugin]
    );

    expect(tickValues(chart.scales.x)).toEqual([0, 1, 2, 5, 10]);
  });

  it('changes no scale by default', () => {
    const plain = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {scales: show});
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}], {scales: show}, undefined, [
      BinEdgeTicksPlugin
    ]);

    expect(tickValues(chart.scales.x)).toEqual(tickValues(plain.scales.x));
  });

  it("runs before the scale's own callback", () => {
    const chart = histogram(
      [{data: thousand, bins: [0, 1, 2, 5, 10]}],
      {
        scales: {
          ...show,
          x: {
            afterBuildTicks: (scale: Scale) => {
              scale.ticks = scale.ticks.filter((tick) => tick.value !== 1);
            }
          }
        },
        plugins: {binEdgeTicks: {scales: ['x']}}
      },
      undefined,
      [BinEdgeTicksPlugin]
    );

    expect(tickValues(chart.scales.x)).toEqual([0, 2, 5, 10]);
  });
});
