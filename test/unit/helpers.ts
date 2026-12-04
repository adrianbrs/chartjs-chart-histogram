import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect} from 'vitest';
import {computeBins} from '../../src/core/index.js';
import type {BinOptions, BinResult, WarningCode} from '../../src/core/index.js';

/**
 * Runs `computeBins` and collects its warnings instead of printing them.
 */
export function bin(
  values: ArrayLike<unknown>,
  options: BinOptions = {}
): BinResult & {warnings: WarningCode[]} {
  const warnings: WarningCode[] = [];
  const result = computeBins(values as ArrayLike<number>, {
    ...options,
    onWarn: (code) => warnings.push(code)
  });
  return {...result, warnings};
}

/**
 * Edges equal within `tolerance` of the largest edge magnitude; the first and last edge
 * must be exact when `exactEnds` is set.
 */
export function expectEdges(
  actual: readonly number[],
  expected: readonly number[],
  {tolerance = 1e-12, exactEnds = false}: {tolerance?: number; exactEnds?: boolean} = {}
): void {
  expect(actual).toHaveLength(expected.length);
  const scale = Math.max(...expected.map(Math.abs), Number.MIN_VALUE);
  expected.forEach((edge, i) => {
    expect(Math.abs(actual[i] - edge), `edge ${String(i)}`).toBeLessThanOrEqual(tolerance * scale);
  });
  if (exactEnds) {
    expect(actual[0]).toBe(expected[0]);
    expect(actual[actual.length - 1]).toBe(expected[expected.length - 1]);
  }
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/**
 * The reproduction data of one issue, from `test/data/issues`.
 */
export interface Issue {
  id: string;
  values: unknown[] | null;
  options: Record<string, unknown> | null;
  expected: string;
}

export function issue(id: string): Issue {
  const path = join(import.meta.dirname, '../data/issues', `${id}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Issue;
}

/**
 * An issue's values, which every regression test needs.
 */
export function issueValues(id: string): unknown[] {
  const {values} = issue(id);
  if (!values) {
    throw new Error(`${id} has no values`);
  }
  return values;
}
