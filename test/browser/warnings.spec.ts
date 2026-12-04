import {describe, expect, it, vi} from 'vitest';
import {histogram, thousand} from './helpers.js';

function spyOnWarn() {
  return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

describe('warnings', () => {
  it('appear once per chart, not once per update', () => {
    const warn = spyOnWarn();
    const chart = histogram([{data: thousand, bins: -3}]);
    chart.update();
    chart.update();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(
      /^chartjs-chart-histogram: dataset 0: .* \(invalid-bins\)$/u
    );

    // Another chart warns again.
    histogram([{data: thousand, bins: -3}]);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('name the dataset that raised them', () => {
    const warn = spyOnWarn();
    histogram([{data: thousand}, {data: thousand, maxBins: -1}]);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/dataset 1: .*\(invalid-option\)$/u);
  });

  it("hint at stat: 'density' for bins of different widths", () => {
    const warn = spyOnWarn();
    const chart = histogram([{data: thousand, bins: [0, 1, 2, 5, 10]}]);
    chart.update();

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/stat 'density'.*\(unequal-widths\)$/u);
  });

  it('give no hint for equal widths, one bin, or another statistic', () => {
    const warn = spyOnWarn();
    histogram([{data: thousand, bins: [0, 5, 10]}]);
    histogram([{data: thousand, bins: [0, 10]}]);
    histogram([{data: thousand, bins: [0, 1, 2, 5, 10], stat: 'density'}]);
    histogram([{data: thousand, bins: [0, 1, 2, 5, 10], stat: 'percent'}]);

    expect(warn).not.toHaveBeenCalled();
  });
});
