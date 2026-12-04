import type {BinOptions, Cumulative, Stat, WarningCode} from './types.js';

/** Reports one warning. */
export type Warn = (code: WarningCode, message: string) => void;

/**
 * The warning callback to use: `onWarn` when it is a function, else one that writes to
 * the console.
 */
export function warner(onWarn: BinOptions['onWarn']): Warn {
  if (typeof onWarn === 'function') {
    return onWarn;
  }
  return (code, message) => {
    // The one place the core writes to the console: no callback was given.
    // eslint-disable-next-line no-console
    console.warn(`chartjs-chart-histogram: ${message} (${code})`);
  };
}

/** `value` when it is one of `allowed`; otherwise warns and returns `fallback`. */
export function oneOf<T>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
  name: string,
  warn: Warn
): T {
  if (value === undefined) {
    return fallback;
  }
  if ((allowed as readonly unknown[]).includes(value)) {
    return value as T;
  }
  warn(
    'invalid-option',
    `${name} must be one of ${allowed.map(describe).join(', ')}, got ${describe(value)}; ${describe(fallback)} is used.`
  );
  return fallback;
}

/** A short text for an option value, for warning messages. */
export function describe(value: unknown): string {
  if (typeof value === 'string') {
    return `'${value}'`;
  }
  if (value instanceof Error) {
    return value.message;
  }
  if (Array.isArray(value)) {
    return `[${value.map(describe).join(', ')}]`;
  }
  if (typeof value === 'function') {
    return 'a function';
  }
  return String(value);
}

/** The `stat` option, or `'count'` with a warning when it is invalid. */
export function readStat(value: unknown, warn: Warn): Stat {
  return oneOf<Stat>(value, ['count', 'relative', 'percent', 'density'], 'count', 'stat', warn);
}

/** The `cumulative` option, or `false` with a warning when it is invalid. */
export function readCumulative(value: unknown, warn: Warn): Cumulative {
  return oneOf<Cumulative>(value, [false, 'forward', 'reverse'], false, 'cumulative', warn);
}
