import {describe, expect, it} from 'vitest';
import * as core from '../../src/core/index.js';
import * as main from '../../src/index.js';

describe('entry points', () => {
  it('load in Node, without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
    expect(main).toBeDefined();
    expect(core).toBeDefined();
  });

  it('main entry exports the chart components, the helpers and the core functions', () => {
    expect(Object.keys(main).sort()).toEqual([
      'BinEdgeTicksPlugin',
      'HistogramController',
      'HistogramDensityController',
      'HistogramElement',
      'HistogramSelection',
      'binEdgeTicks',
      'computeBins',
      'computeDensity',
      'getBins'
    ]);
    expect(main.BinEdgeTicksPlugin.id).toBe('binEdgeTicks');
    expect(main.HistogramController.id).toBe('histogram');
    expect(main.HistogramElement.id).toBe('histogram');
    expect(main.HistogramDensityController.id).toBe('histogramDensity');
    expect(main.HistogramSelection.id).toBe('histogramSelection');
  });

  it('core entry exports computeBins and computeDensity only', () => {
    expect(Object.keys(core).sort()).toEqual(['computeBins', 'computeDensity']);
    expect(core.computeBins).toBe(main.computeBins);
    expect(core.computeDensity).toBe(main.computeDensity);
  });
});
