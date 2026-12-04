/// <reference types="vite/client" />
// The histogram with the most used Chart.js plugins: zoom, data labels and annotations.
import {Chart} from 'chart.js';
import type {Plugin} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import type {Context} from 'chartjs-plugin-datalabels';
import zoomPlugin from 'chartjs-plugin-zoom';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {getBins} from '../../src/index.js';
import {bars, bins, expectBarsOnEdges, histogram, span} from './helpers.js';

interface Issue {
  values: number[];
  options: Record<string, unknown>;
}

const issues = import.meta.glob<Issue>('../data/issues/*.json', {eager: true, import: 'default'});
const hc8117 = issues['../data/issues/hc-8117.json'];

// The plugin's types describe its module, not the plugin object it exports by default.
const datalabels = ChartDataLabels as unknown as Plugin<'histogram'>;

const values = Array.from({length: 400}, (_, i) => ((i * 37) % 100) + (i % 7));

describe('with other plugins', () => {
  beforeAll(() => {
    // Both plugins register element defaults, so they must be registered, not inline.
    Chart.register(zoomPlugin, annotationPlugin);
  });

  afterAll(() => {
    Chart.unregister(zoomPlugin, annotationPlugin);
  });

  it('after a zoom and a pan, the bars still sit on their edges', () => {
    const chart = histogram([{data: values, bins: 10}]);
    const zoomable = chart as unknown as {
      zoom: (amount: number) => void;
      pan: (delta: {x: number}) => void;
      resetZoom: () => void;
    };
    const {edges} = bins(chart);

    // 1.5 shows half of the range.
    zoomable.zoom(1.5);
    expect(chart.scales.x.max - chart.scales.x.min).toBeLessThan(edges[10] - edges[0]);
    expectBarsOnEdges(chart);
    zoomable.pan({x: 60});
    expectBarsOnEdges(chart);
    // Zooming changes the view only: the bins stay the same.
    expect(bins(chart).edges).toEqual(edges);
    zoomable.resetZoom();
    expect([chart.scales.x.min, chart.scales.x.max]).toEqual([edges[0], edges[10]]);
  });

  describe('data labels', () => {
    /** The labels the plugin laid out, as {index, text, rect}. */
    function labels(chart: Chart<'histogram'>) {
      const state = (
        chart as unknown as {
          $datalabels: {
            _labels: {
              $context: {dataIndex: number};
              _model: {lines: string[]} | null;
              $layout: {_box: {_rect: {x: number; y: number; w: number; h: number}}};
            }[];
          };
        }
      ).$datalabels;
      // A label that `display` hides has no model.
      return state._labels
        .filter((label) => label._model !== null)
        .map((label) => ({
          index: label.$context.dataIndex,
          text: label._model?.lines.join(' ') ?? '',
          rect: label.$layout._box._rect
        }))
        .sort((a, b) => a.index - b.index);
    }

    // `dataset.data` holds the raw values, so labels read the bins, and skip empty ones.
    const showBins = {
      formatter: (_value: unknown, context: Context) =>
        getBins(context.chart, context.datasetIndex)?.values[context.dataIndex],
      display: (context: Context) =>
        (getBins(context.chart, context.datasetIndex)?.values[context.dataIndex] ?? 0) > 0
    };

    it.each(['start', 'end'] as const)(
      'hc-8117 one label per bin, with its count, at the bar %s',
      (anchor) => {
        const chart = histogram(
          [{data: hc8117.values, ...hc8117.options}],
          {plugins: {datalabels: {...showBins, anchor, align: 'end'}}} as never,
          undefined,
          [datalabels]
        );
        const {counts} = bins(chart);
        expect(counts).toEqual([1, 7, 11, 14, 24, 37, 13, 18, 10, 9, 3, 2, 1]);

        const drawn = labels(chart);
        expect(drawn.map((label) => label.text)).toEqual(counts.map(String));
        for (const label of drawn) {
          const bar = bars(chart)[label.index];
          const [left, right] = span(bar);
          // The label is centred on its bar.
          const center = label.rect.x + label.rect.w / 2;
          expect(center).toBeGreaterThan(left);
          expect(center).toBeLessThan(right);
          expect(Math.abs(center - bar.x)).toBeLessThanOrEqual(1);
          // align 'end' puts the label above its anchor point.
          const anchorY = anchor === 'start' ? bar.base : bar.y;
          expect(label.rect.y + label.rect.h).toBeLessThanOrEqual(anchorY + 1);
          expect(label.rect.y + label.rect.h).toBeGreaterThan(anchorY - 10);
        }
      }
    );

    it('empty bins get no label', () => {
      const chart = histogram(
        [{data: [0.5, 0.5, 3.5], bins: [0, 1, 2, 3, 4]}],
        {plugins: {datalabels: showBins}},
        undefined,
        [datalabels]
      );

      expect(labels(chart).map((label) => [label.index, label.text])).toEqual([
        [0, '2'],
        [3, '1']
      ]);
    });
  });

  it('annotation lines at the mean and the median sit on their values', () => {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const sorted = [...values].sort((a, b) => a - b);
    const median = (sorted[199] + sorted[200]) / 2;
    const chart = histogram([{data: values, bins: 10}], {
      plugins: {
        annotation: {
          annotations: {
            mean: {type: 'line', scaleID: 'x', value: mean},
            median: {type: 'line', scaleID: 'x', value: median}
          }
        }
      }
    });
    const lines = (
      annotationPlugin as unknown as {getAnnotations: (chart: Chart) => {x: number; x2: number}[]}
    ).getAnnotations(chart);

    expect(mean).not.toBe(median);
    for (const [index, value] of [mean, median].entries()) {
      expect(lines[index].x).toBeCloseTo(chart.scales.x.getPixelForValue(value), 6);
      expect(lines[index].x2).toBeCloseTo(lines[index].x, 6);
    }
  });
});
