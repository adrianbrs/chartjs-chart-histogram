import {describe, expect, it, vi} from 'vitest';
import {warnOnce} from '../../../src/chart/warn.js';

describe('warnOnce', () => {
  it('shows each code once per chart', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const chart = {};
    const other = {};

    warnOnce(chart, 0, 'max-bins', 'too many bins');
    warnOnce(chart, 1, 'max-bins', 'too many bins again');
    warnOnce(chart, 0, 'precision', 'bins too narrow');
    warnOnce(other, 2, 'max-bins', 'too many bins');

    expect(warn.mock.calls).toEqual([
      ['chartjs-chart-histogram: dataset 0: too many bins (max-bins)'],
      ['chartjs-chart-histogram: dataset 0: bins too narrow (precision)'],
      ['chartjs-chart-histogram: dataset 2: too many bins (max-bins)']
    ]);
  });
});
