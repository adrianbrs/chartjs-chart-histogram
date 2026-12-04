import {Interaction} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {binMode} from '../../src/chart/interaction.js';
import {active, at, bars, fourEdges, histogram, pointer, withEmptyBin} from './helpers.js';
import type {Bar} from './helpers.js';

function centerOf(bar: Bar): {x: number; y: number} {
  const {x, y} = bar.getCenterPoint(true);
  return {x: x ?? Number.NaN, y: y ?? Number.NaN};
}

function tooltipText(chart: ReturnType<typeof histogram>): {title: string[]; body: string[]} {
  const tooltip = chart.tooltip;
  return {
    title: tooltip?.title ?? [],
    body: (tooltip?.body ?? []).flatMap((item) => item.lines)
  };
}

// Bins narrow, wide, narrow: the pointer at 9 is inside the wide bin, but nearer the
// center of the last bin (10.05) than its own (5.05).
const narrowWideNarrow = {data: [0.05, 1, 5, 9, 10.05], bins: [0, 0.1, 10, 10.1]};

describe('interaction', () => {
  it('registers the bin mode with Chart.js', () => {
    expect(Interaction.modes.bin).toBe(binMode);
  });

  describe('tooltip', () => {
    it('shows the range and the count of the first, a middle and the last bin', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}]);

      await pointer(chart, centerOf(bars(chart)[0]));
      expect(tooltipText(chart)).toEqual({title: ['[0, 1)'], body: ['5']});

      await pointer(chart, centerOf(bars(chart)[1]));
      expect(tooltipText(chart)).toEqual({title: ['[1, 2)'], body: ['1']});

      await pointer(chart, centerOf(bars(chart)[3]));
      expect(tooltipText(chart)).toEqual({title: ['[3, 4]'], body: ['3']});
    });

    it('shows nothing over an empty bin', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}]);

      await pointer(chart, centerOf(bars(chart)[0]));
      expect(active(chart)).toEqual([[0, 0]]);

      await pointer(chart, at(chart, 2.5, 0.1));
      expect(active(chart)).toEqual([]);
      expect(chart.tooltip?.getActiveElements()).toEqual([]);
    });

    it('puts the dataset label before the value', async () => {
      const chart = histogram([{label: 'Height', data: withEmptyBin, bins: fourEdges}]);

      await pointer(chart, centerOf(bars(chart)[0]));
      expect(tooltipText(chart).body).toEqual(['Height: 5']);
    });

    it.each([
      ['forward', ['≤ 1', '≤ 2', '≤ 4']],
      ['reverse', ['≥ 0', '≥ 1', '≥ 3']]
    ] as const)('words cumulative %s bins as running totals', async (cumulative, titles) => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, cumulative}]);
      const seen: string[] = [];
      for (const index of [0, 1, 3]) {
        await pointer(chart, at(chart, index + 0.5, 0.1));
        seen.push(...tooltipText(chart).title);
      }
      expect(seen).toEqual(titles);
    });

    it("words closed: 'right' bins", async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, closed: 'right'}]);

      await pointer(chart, centerOf(bars(chart)[0]));
      expect(tooltipText(chart).title).toEqual(['[0, 1]']);
      await pointer(chart, centerOf(bars(chart)[1]));
      expect(tooltipText(chart).title).toEqual(['(1, 2]']);
    });

    it.each([
      ['relative', '0.5556'],
      ['percent', '55.56%'],
      ['density', '0.5556']
    ] as const)('formats the %s statistic', async (stat, value) => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges, stat}]);

      await pointer(chart, centerOf(bars(chart)[0]));
      expect(tooltipText(chart).body).toEqual([value]);
    });

    it("formats in the chart's locale", async () => {
      const chart = histogram([{data: [0.25, 0.75, 0.75], bins: [0, 0.5, 1], stat: 'percent'}], {
        locale: 'de-DE'
      });

      await pointer(chart, centerOf(bars(chart)[1]));
      expect(tooltipText(chart)).toEqual({title: ['[0,5; 1]'], body: ['66,67 %']});
    });
  });

  describe('the bin mode', () => {
    it('selects a bin with the pointer above its short bar', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}]);

      await pointer(chart, {x: at(chart, 1.5, 0).x, y: chart.chartArea.top + 5});
      expect(active(chart)).toEqual([[0, 1]]);
    });

    it('selects a wide bin anywhere along it, beside a narrow first bin', async () => {
      const chart = histogram([{data: [0.05, 1, 2, 3, 9], bins: [0, 0.1, 10]}]);

      await pointer(chart, at(chart, 9, 0.1));
      expect(active(chart)).toEqual([[0, 1]]);
      expect(tooltipText(chart).title).toEqual(['[0.1, 10]']);
    });

    it('selects the bin under the pointer, not the nearest bar center', async () => {
      const chart = histogram([narrowWideNarrow]);

      await pointer(chart, {x: at(chart, 9, 0).x, y: chart.chartArea.top + 5});
      expect(active(chart)).toEqual([[0, 1]]);
    });

    it('leaves nothing active across consecutive empty bins', async () => {
      const chart = histogram([{data: [0.5, 0.5, 5.5], bins: [0, 1, 2, 3, 4, 5, 6]}]);

      await pointer(chart, at(chart, 0.5, 0.1));
      expect(active(chart)).toEqual([[0, 0]]);
      for (const value of [1.2, 2.5, 3.5, 4.8]) {
        await pointer(chart, at(chart, value, 0.1));
        expect(active(chart), String(value)).toEqual([]);
      }
      await pointer(chart, at(chart, 5.5, 0.1));
      expect(active(chart)).toEqual([[0, 5]]);
    });

    it('selects nothing outside the chart area', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {
        scales: {x: {display: true}, y: {display: true}}
      });
      const area = chart.chartArea;

      await pointer(chart, {x: at(chart, 0.5, 0).x, y: area.bottom + 5});
      expect(active(chart)).toEqual([]);
      await pointer(chart, {x: area.left - 5, y: at(chart, 0, 1).y});
      expect(active(chart)).toEqual([]);
    });

    it('selects nothing outside the chart area when called directly', () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {
        scales: {x: {display: true}, y: {display: true}}
      });
      const {x} = at(chart, 0.5, 0);
      const below = {type: 'mousemove', native: null, x, y: chart.chartArea.bottom + 5} as const;
      const inside = {...below, y: chart.chartArea.bottom - 5};
      const options = {intersect: false};

      expect(chart.getElementsAtEventForMode(below as never, 'bin', options, false)).toEqual([]);
      expect(
        chart.getElementsAtEventForMode(inside as never, 'bin', options, false).map((i) => i.index)
      ).toEqual([0]);
    });

    it('hit tests horizontal bars along the y axis', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {
        indexAxis: 'y',
        interaction: {mode: 'nearest', intersect: true}
      });

      await pointer(chart, {x: chart.chartArea.right - 5, y: at(chart, 1.5, 0, true).y});
      expect(active(chart)).toEqual([[0, 1]]);
    });

    it('selects along the y axis for horizontal bars', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {indexAxis: 'y'});

      await pointer(chart, {x: chart.chartArea.right - 5, y: at(chart, 1.5, 0, true).y});
      expect(active(chart)).toEqual([[0, 1]]);
      expect(tooltipText(chart).title).toEqual(['[1, 2)']);
    });

    it('selects one bin in each visible histogram dataset', async () => {
      const chart = histogram([
        {data: withEmptyBin, bins: fourEdges},
        {data: [0.5, 1.5, 2.5, 2.5], bins: fourEdges},
        {data: [2.5], bins: fourEdges, hidden: true}
      ]);

      await pointer(chart, at(chart, 2.5, 0.1));
      expect(active(chart)).toEqual([[1, 2]]);

      await pointer(chart, at(chart, 1.5, 0.1));
      expect(active(chart)).toEqual([
        [0, 1],
        [1, 1]
      ]);
    });

    it('works with index mode and intersect: true too', async () => {
      const chart = histogram([narrowWideNarrow], {interaction: {mode: 'index', intersect: true}});

      await pointer(chart, {x: at(chart, 9, 0).x, y: chart.chartArea.top + 5});
      expect(active(chart)).toEqual([[0, 1]]);
    });

    it('hit testing never selects an empty bin', async () => {
      const chart = histogram([{data: withEmptyBin, bins: fourEdges}], {
        interaction: {mode: 'nearest', intersect: true}
      });

      await pointer(chart, at(chart, 2.5, 0));
      expect(active(chart)).toEqual([]);
      await pointer(chart, {x: at(chart, 3.5, 0).x, y: chart.chartArea.top + 2});
      expect(active(chart)).toEqual([[0, 3]]);
    });
  });
});
