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

  it('main entry exports the chart components, the helpers and computeBins', () => {
    expect(Object.keys(main).sort()).toEqual([
      'BinEdgeTicksPlugin',
      'HistogramController',
      'HistogramElement',
      'binEdgeTicks',
      'computeBins',
      'getBins'
    ]);
    expect(main.BinEdgeTicksPlugin.id).toBe('binEdgeTicks');
    expect(main.HistogramController.id).toBe('histogram');
    expect(main.HistogramElement.id).toBe('histogram');
  });

  it('core entry exports computeBins only', () => {
    expect(Object.keys(core)).toEqual(['computeBins']);
    expect(core.computeBins).toBe(main.computeBins);
  });
});
