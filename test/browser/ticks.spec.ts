import type {Scale} from 'chart.js';
import {toFont} from 'chart.js/helpers';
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

// The bins of the docs homepage: 16 bins from 134.7 to 195.5.
const homeEdges = Array.from({length: 17}, (_, i) => Number((134.7 + i * 3.8).toFixed(1)));
const homeValues = homeEdges.slice(0, -1).map((edge) => edge + 1);

/** Whether each tick label ends before the next one starts along the axis. */
function labelsApart(scale: Scale): boolean {
  const {ctx} = scale;
  ctx.save();
  ctx.font = toFont((scale.options as unknown as {ticks: {font: never}}).ticks.font).string;
  const widths = scale.ticks.map((tick) => ctx.measureText(String(tick.label)).width);
  ctx.restore();
  return scale.ticks.slice(1).every((_, i) => {
    const gap = Math.abs(scale.getPixelForTick(i + 1) - scale.getPixelForTick(i));
    return gap > (widths[i] + widths[i + 1]) / 2;
  });
}

describe('round ticks on the bin axis', () => {
  it('puts the ticks on round values inside the range, so no labels overlap', () => {
    const chart = histogram([{data: homeValues, bins: homeEdges}], {scales: show});
    const x = chart.scales.x;

    expect([x.min, x.max]).toEqual([134.7, 195.5]);
    expect(tickValues(x)).toEqual([140, 150, 160, 170, 180, 190]);
    expect(labelsApart(x)).toBe(true);
  });

  it("replaces Chart.js's ticks, which overlap on this axis", () => {
    // A callback of the user's own replaces the default one.
    const chart = histogram([{data: homeValues, bins: homeEdges}], {
      scales: {...show, x: {afterBuildTicks: () => undefined}}
    });
    const values = tickValues(chart.scales.x);

    expect(values.slice(0, 2)).toEqual([134.7, 144.7]);
    expect(values.slice(-2)).toEqual([194.7, 195.5]);
    expect(labelsApart(chart.scales.x)).toBe(false);
  });

  it('keeps small steps exact', () => {
    const edges = [0.13, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.87];
    const chart = histogram([{data: [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75], bins: edges}], {
      scales: show
    });

    expect(tickValues(chart.scales.x)).toEqual([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]);
  });

  it('follows horizontal bars on the y axis', () => {
    const chart = histogram([{data: homeValues, bins: homeEdges}], {indexAxis: 'y', scales: show});

    expect(tickValues(chart.scales.y)).toEqual([140, 150, 160, 170, 180, 190]);
  });

  it('runs from the right on a reversed axis', () => {
    const chart = histogram([{data: homeValues, bins: homeEdges}], {
      scales: {...show, x: {reverse: true}}
    });

    expect(tickValues(chart.scales.x)).toEqual([190, 180, 170, 160, 150, 140]);
    expect(chart.scales.x.getPixelForTick(0)).toBeLessThan(chart.scales.x.getPixelForTick(5));
  });

  it('keeps round values inside a min and max of the user', () => {
    const chart = histogram([{data: homeValues, bins: homeEdges}], {
      scales: {...show, x: {min: 133, max: 197}}
    });

    expect(tickValues(chart.scales.x)).toEqual([140, 150, 160, 170, 180, 190]);
  });

  it.each([
    ['a stepSize', {ticks: {stepSize: 7}}],
    ['a count', {ticks: {count: 4}}],
    ["bounds 'ticks'", {bounds: 'ticks'}]
  ] as [string, object][])("leaves Chart.js's ticks alone with %s", (_, x) => {
    const chart = histogram([{data: homeValues, bins: homeEdges}], {
      scales: {...show, x: x as never}
    });
    const plain = histogram([{data: homeValues, bins: homeEdges}], {
      scales: {...show, x: {...x, afterBuildTicks: () => undefined} as never}
    });

    expect(tickValues(chart.scales.x)).toEqual(tickValues(plain.scales.x));
  });

  it('leaves a logarithmic axis alone', () => {
    const edges = [1, 10, 100, 1000];
    const options = {scales: {...show, x: {type: 'logarithmic' as const}}};
    const chart = histogram([{data: [5, 50, 500], bins: edges}], options);
    const plain = histogram([{data: [5, 50, 500], bins: edges}], {
      scales: {...show, x: {type: 'logarithmic' as const, afterBuildTicks: () => undefined}}
    });

    expect(tickValues(chart.scales.x)).toEqual(tickValues(plain.scales.x));
  });

  it('leaves the edges of the binEdgeTicks plugin in place', () => {
    const chart = histogram(
      [{data: homeValues, bins: homeEdges}],
      {scales: show, plugins: {binEdgeTicks: {scales: ['x']}}},
      undefined,
      [BinEdgeTicksPlugin]
    );

    expect(tickValues(chart.scales.x)).toEqual(homeEdges);
  });

  it('keeps the ticks of a range narrower than two steps', () => {
    const chart = histogram([{data: [1.01, 1.02], bins: [1.003, 1.027]}], {scales: show});
    const values = tickValues(chart.scales.x);

    expect(values.length).toBeGreaterThanOrEqual(2);
    expect(values[0]).toBeGreaterThanOrEqual(1.003);
    expect(values.at(-1)).toBeLessThanOrEqual(1.027);
  });
});
