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

  it('inherits the bar defaults and uses its own element', () => {
    expect(Chart.defaults.datasets.histogram).toMatchObject({
      dataElementType: 'histogram',
      grouped: true
    });
    expect(Chart.defaults.elements.histogram).toMatchObject({borderWidth: 0});
  });

  // The placeholder controller still uses the bar chart's category axis; the labels go
  // away in milestone M2.
  it('draws one HistogramElement per data point', () => {
    const chart = acquireChart({
      type: 'histogram',
      data: {
        labels: ['a', 'b', 'c'],
        datasets: [{data: [1, 2, 3]}]
      }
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
