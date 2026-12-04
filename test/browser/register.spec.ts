import {Chart} from 'chart.js';
import {acquireChart} from 'chartjs-test-utils';
import {describe, expect, it} from 'vitest';
import {HistogramController, HistogramElement} from '../../src/index.js';

describe('registration', () => {
  it('registers the controller and the element as "histogram"', () => {
    expect(HistogramController.id).toBe('histogram');
    expect(Chart.registry.getController('histogram')).toBe(HistogramController);
    expect(Chart.registry.getElement('histogram')).toBe(HistogramElement);
  });

  it('has the histogram defaults on top of the bar defaults, and its own element', () => {
    expect(Chart.defaults.datasets.histogram).toMatchObject({
      dataElementType: 'histogram',
      bins: 'auto',
      closed: 'left',
      maxBins: 1000,
      stat: 'count',
      cumulative: false,
      gap: 0,
      // Inherited from the bar chart, and ignored.
      grouped: true
    });
    expect(Chart.defaults.elements.histogram).toMatchObject({borderWidth: 0});
  });

  it('draws one HistogramElement per bin', () => {
    const chart = acquireChart({
      type: 'histogram',
      data: {datasets: [{data: [1, 2, 3, 4, 5, 6], bins: 3}]}
    });

    expect(chart).toBeValidChart();

    const meta = chart.getDatasetMeta(0);
    expect(meta.type).toBe('histogram');
    expect(meta.data).toHaveLength(3);
    for (const element of meta.data) {
      expect(element).toBeInstanceOf(HistogramElement);
    }
  });
});
