import {describe, expect, it} from 'vitest';
import {formatRange, formatValue} from '../../../src/chart/label.js';
import type {RangeContext} from '../../../src/chart/label.js';

const interior: RangeContext = {closed: 'left', cumulative: false, first: false, last: false};

function range(x0: number, x1: number, context: Partial<RangeContext> = {}, locale = 'en-US') {
  return formatRange(x0, x1, {...interior, locale, ...context});
}

describe('formatRange', () => {
  describe('the label table', () => {
    it.each([
      ["closed: 'left', interior bin", 10, 20, {}, '[10, 20)'],
      ["closed: 'left', first bin", 0, 10, {first: true}, '[0, 10)'],
      ["closed: 'left', last bin", 90, 100, {last: true}, '[90, 100]'],
      ["closed: 'right', interior bin", 10, 20, {closed: 'right'}, '(10, 20]'],
      ["closed: 'right', first bin", 0, 10, {closed: 'right', first: true}, '[0, 10]'],
      ["closed: 'right', last bin", 90, 100, {closed: 'right', last: true}, '(90, 100]'],
      ['the only bin', 0, 10, {first: true, last: true}, '[0, 10]'],
      ["cumulative: 'forward'", 10, 20, {cumulative: 'forward'}, '≤ 20'],
      ["cumulative: 'reverse'", 10, 20, {cumulative: 'reverse'}, '≥ 10']
    ] as const)('%s', (_name, x0, x1, context, expected) => {
      expect(range(x0, x1, context)).toBe(expected);
    });
  });

  describe('locales', () => {
    it('uses the grouping and decimal marks of the locale', () => {
      expect(range(1000, 1000.5)).toBe('[1,000, 1,000.5)');
      expect(range(1000, 1000.5, {}, 'de-DE')).toBe('[1.000; 1.000,5)');
    });

    it('separates the edges with a semicolon where the comma is the decimal mark', () => {
      expect(range(0, 0.5, {}, 'de-DE')).toBe('[0; 0,5)');
      expect(range(0, 0.5, {}, 'pt-BR')).toBe('[0; 0,5)');
      expect(range(0, 0.5, {}, 'en-US')).toBe('[0, 0.5)');
    });

    it('cumulative labels follow the locale too', () => {
      expect(range(0, 0.5, {cumulative: 'forward'}, 'de-DE')).toBe('≤ 0,5');
    });

    it('falls back to the default locale when none is given', () => {
      const text = formatRange(10, 20, {...interior});
      expect(text).toMatch(/^\[10[,;] 20\)$/u);
    });
  });

  describe('fraction digits come from the bin width', () => {
    const exponents = Array.from({length: 19}, (_, i) => i - 9);

    /** The two edges as printed in en-US, back as numbers. */
    function parse(text: string): [number, number] {
      const [lower, upper] = text.slice(1, -1).split(', ');
      return [Number(lower.replaceAll(',', '')), Number(upper.replaceAll(',', ''))];
    }

    it.each(exponents)('width 1e%i: both edges print apart and within a thousandth', (e) => {
      const width = 10 ** e;
      for (const x0 of [0, 3 * width, 1234.5678 * width, -7 * width, 1e6 * width + width / 3]) {
        const x1 = x0 + width;
        const text = range(x0, x1);
        const [a, b] = parse(text);
        expect(a, text).not.toBe(b);
        expect(Math.abs(a - x0), text).toBeLessThanOrEqual(width * 1e-3);
        expect(Math.abs(b - x1), text).toBeLessThanOrEqual(width * 1e-3);
      }
    });

    it('prints no more digits than the width needs', () => {
      expect(range(0.1, 0.2)).toBe('[0.1, 0.2)');
      expect(range(0, 0.25)).toBe('[0, 0.25)');
      expect(range(1 / 3, 2 / 3)).toBe('[0.3333, 0.6667)');
      // Within a thousandth of the width: a wide bin rounds its edges to whole numbers.
      expect(range(1000, 2500.5)).toBe('[1,000, 2,501)');
      expect(range(1e6, 2e6)).toBe('[1,000,000, 2,000,000)');
    });

    it('never prints -0', () => {
      expect(range(-1e-12, 1)).toBe('[0, 1)');
      expect(range(-1, -1e-12)).toBe('[-1, 0)');
    });

    it('stops at 20 fraction digits', () => {
      const text = range(0.1, 0.1 + 2 ** -56);
      expect(text).toMatch(/^\[0\.1\d*, 0\.1\d*\)$/u);
    });

    it('a zero or infinite width prints whole numbers', () => {
      expect(range(5, 5)).toBe('[5, 5)');
      expect(range(-Number.MAX_VALUE, Number.MAX_VALUE)).toMatch(/^\[-[\d,]+, [\d,]+\)$/u);
    });
  });
});

describe('formatValue', () => {
  it.each([
    ['count', 1234, 'en-US', '1,234'],
    ['count', 0, 'en-US', '0'],
    ['count', 2.25, 'en-US', '2.25'],
    ['count', 1234, 'de-DE', '1.234'],
    ['relative', 0.123456, 'en-US', '0.1235'],
    ['relative', 0.5, 'en-US', '0.5'],
    ['density', 12345.678, 'en-US', '12,350'],
    ['density', 0.000123456, 'de-DE', '0,0001235'],
    ['percent', 12.3456, 'en-US', '12.35%'],
    ['percent', 100, 'en-US', '100%'],
    ['percent', 12.3456, 'de-DE', '12,35 %']
  ] as const)('%s %s in %s', (stat, value, locale, expected) => {
    expect(formatValue(value, stat, locale)).toBe(expected);
  });
});
