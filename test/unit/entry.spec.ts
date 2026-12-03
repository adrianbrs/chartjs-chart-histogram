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

  it('main entry exports the controller, the element and computeBins', () => {
    expect(Object.keys(main).sort()).toEqual([
      'HistogramController',
      'HistogramElement',
      'computeBins'
    ]);
    expect(main.HistogramController.id).toBe('histogram');
    expect(main.HistogramElement.id).toBe('histogram');
  });

  it('core entry exports computeBins only', () => {
    expect(Object.keys(core)).toEqual(['computeBins']);
    expect(core.computeBins).toBe(main.computeBins);
  });
});
