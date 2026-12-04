import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import type {RuleName} from '../../../src/core/index.js';
import {ruleBinCount} from '../../../src/core/rules.js';
import {extent} from '../../../src/core/stats.js';
import {checksum, datasets, numeric} from '../../data/datasets.js';

interface GoldenEntry {
  name: string;
  bins: number | RuleName;
  range: [number, number] | null;
  edges?: number[];
  counts?: number[];
  binCount?: number;
  skipped?: string;
  error?: string;
}

interface Golden {
  dataset: string;
  numpy: string;
  n: number;
  checksum: string;
  cases: GoldenEntry[];
}

const directory = join(import.meta.dirname, '../../golden/numpy');
const goldens = readdirSync(directory)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(directory, file), 'utf8')) as Golden);

/**
 * The only places where this plugin and numpy may disagree, each with its reason. A
 * difference not listed here fails, and so does an entry here that no longer differs.
 */
const ALL_EQUAL =
  'all values equal with a fixed count: numpy spreads the bins over one unit, this plugin returns one bin';
const DOANE_SMALL = 'doane on fewer than 3 values: numpy gives one bin, this plugin uses sturges';
const FD_ZERO_IQR = 'fd with an IQR of 0: numpy gives one bin, this plugin uses sturges';
const ALLOWED: Record<string, string> = {
  'D02.bins-5': ALL_EQUAL,
  'D02.bins-10': ALL_EQUAL,
  'D03.bins-5': ALL_EQUAL,
  'D03.bins-10': ALL_EQUAL,
  'D13.bins-5': ALL_EQUAL,
  'D13.bins-10': ALL_EQUAL,
  'D04.doane': DOANE_SMALL,
  'D12.doane': DOANE_SMALL,
  'D14.doane': DOANE_SMALL,
  'D15.doane': DOANE_SMALL,
  'D11.fd': FD_ZERO_IQR,
  'D25.fd': FD_ZERO_IQR
};

/** Edges agree when they differ by at most 1e-12 of the largest edge magnitude. */
const TOLERANCE = 1e-12;

function differs(golden: GoldenEntry, edges: number[], counts: number[]): boolean {
  const expected = golden.edges ?? [];
  if (edges.length !== expected.length) {
    return true;
  }
  const scale = Math.max(...expected.map(Math.abs));
  if (expected.some((edge, i) => Math.abs(edge - edges[i]) > TOLERANCE * scale)) {
    return true;
  }
  return golden.counts?.some((count, i) => count !== counts[i]) ?? true;
}

describe('numpy parity', () => {
  it('has a golden file for every numeric dataset', () => {
    const ids = datasets()
      .map((dataset) => dataset.id)
      .filter((id) => id !== 'D01');
    expect(goldens.map((golden) => golden.dataset).sort()).toEqual(ids);
  });

  for (const golden of goldens) {
    describe(`${golden.dataset} (numpy ${golden.numpy})`, () => {
      const dataset = datasets().find((candidate) => candidate.id === golden.dataset);
      if (!dataset) {
        throw new Error(`no dataset ${golden.dataset}`);
      }
      const data = numeric(dataset);

      it('is built from the same data', () => {
        expect({n: data.length, checksum: checksum(data)}, 'dataset changed').toEqual({
          n: golden.n,
          checksum: golden.checksum
        });
      });

      for (const entry of golden.cases) {
        const key = `${golden.dataset}.${entry.name}`;
        it(entry.name, () => {
          const warnings: string[] = [];
          const result = computeBins(dataset.values as ArrayLike<number | null>, {
            bins: entry.bins,
            ...(entry.range ? {domain: entry.range} : {}),
            maxBins: 100_000,
            onWarn: (code) => warnings.push(code)
          });
          const total = result.counts.reduce((sum, count) => sum + count, 0);
          expect(total).toBe(data.length);
          expect(result.edges.every(Number.isFinite)).toBe(true);

          if (entry.error) {
            // numpy fails; this plugin must still give finite bins.
            expect(result.counts.length).toBeGreaterThan(0);
            return;
          }
          if (entry.skipped) {
            // Too many bins to record: compare the count numpy would use.
            const {count} = ruleBinCount(
              entry.bins as RuleName,
              data,
              extent(data),
              extent(data).max - extent(data).min
            );
            expect(count).toBe(entry.binCount);
            expect(warnings).toEqual(['max-bins']);
            return;
          }
          const different = differs(entry, result.edges, result.counts);
          if (key in ALLOWED) {
            expect(different, `${key} is allowed to differ but matches`).toBe(true);
          } else {
            expect(result.counts).toEqual(entry.counts);
            expect(different).toBe(false);
          }
        });
      }
    });
  }
});
