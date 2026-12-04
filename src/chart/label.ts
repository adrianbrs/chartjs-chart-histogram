import type {Closed, Cumulative, Stat} from '../core/types.js';

/** Where a bin sits, and how the dataset counts. */
export interface RangeContext {
  closed: Closed;
  cumulative: Cumulative;
  /** The bin is the first one. */
  first: boolean;
  /** The bin is the last one. */
  last: boolean;
  /** A BCP 47 locale, or undefined for the runtime's default. */
  locale?: string;
}

/** An edge prints within this share of the bin width of its true value. */
const PRINT_TOLERANCE = 1e-3;

/** `Intl.NumberFormat` accepts at most 20 fraction digits in every supported runtime. */
const MAX_DIGITS = 20;

const formats = new Map<string, Intl.NumberFormat>();

/** One cached formatter per locale and option set: building one is slow. */
function format(locale: string | undefined, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let formatter = formats.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    formats.set(key, formatter);
  }
  return formatter;
}

/**
 * The fewest fraction digits that print both edges of a bin within a thousandth of its
 * width, and differently from each other.
 */
function fractionDigits(x0: number, x1: number): number {
  const width = Math.abs(x1 - x0);
  if (!(width > 0) || !Number.isFinite(width)) {
    return 0;
  }
  const tolerance = width * PRINT_TOLERANCE;
  let digits = Math.max(0, Math.ceil(-Math.log10(width)));
  while (digits < MAX_DIGITS) {
    const a = round(x0, digits);
    const b = round(x1, digits);
    if (a !== b && Math.abs(a - x0) <= tolerance && Math.abs(b - x1) <= tolerance) {
      break;
    }
    digits++;
  }
  return Math.min(digits, MAX_DIGITS);
}

/** `value` rounded to `digits` decimals, with -0 turned into 0 so it never prints "-0". */
function round(value: number, digits: number): number {
  return Number(value.toFixed(digits)) || 0;
}

/**
 * The text of a bin's range: `[10, 20)` with interval brackets, or `≤ 20` and `≥ 10` in
 * cumulative mode. Both edges get the same number of fraction digits, enough to tell
 * them apart.
 */
export function formatRange(x0: number, x1: number, context: RangeContext): string {
  const digits = fractionDigits(x0, x1);
  const formatter = format(context.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits
  });
  const lower = formatter.format(round(x0, digits));
  const upper = formatter.format(round(x1, digits));
  if (context.cumulative === 'forward') {
    return `≤ ${upper}`;
  }
  if (context.cumulative === 'reverse') {
    return `≥ ${lower}`;
  }
  // The outermost bin also holds its outer edge.
  const open = context.closed === 'left' || context.first ? '[' : '(';
  const close = context.closed === 'right' || context.last ? ']' : ')';
  return `${open}${lower}${separator(context.locale)} ${upper}${close}`;
}

/**
 * The separator between the two edges: a comma, or a semicolon where the comma is the
 * decimal mark, as ISO 80000-2 does, so `[0,5; 1)` cannot be read as three numbers.
 */
function separator(locale: string | undefined): string {
  const parts = format(locale, {minimumFractionDigits: 1}).formatToParts(0.5);
  const decimal = parts.find((part) => part.type === 'decimal');
  return decimal?.value === ',' ? ';' : ',';
}

/**
 * The text of a bin's value: whole counts as integers, fractional counts (weighted data)
 * and the relative and density statistics to 4 significant digits, percentages with
 * the locale's percent sign.
 */
export function formatValue(value: number, stat: Stat, locale?: string): string {
  if (stat === 'percent') {
    return format(locale, {style: 'percent', maximumSignificantDigits: 4}).format(value / 100);
  }
  if (stat === 'count' && Number.isInteger(value)) {
    return format(locale, {maximumFractionDigits: 0}).format(value);
  }
  return format(locale, {maximumSignificantDigits: 4}).format(value);
}
