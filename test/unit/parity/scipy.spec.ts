import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {computeDensity} from '../../../src/core/index.js';
import type {DensityOptions} from '../../../src/core/index.js';
import {checksum, datasets, numeric, weightedDatasets} from '../../data/datasets.js';

interface GoldenEntry {
  name: 'scott' | 'silverman' | 'normal' | 'bandwidth' | 'domain';
  x?: number[];
  y?: number[];
  bandwidth?: number | null;
  /** The rule's bandwidth from the exact sample variance, for datasets of up to 10,000 values. */
  exactBandwidth?: number;
  h?: number;
  domain?: [number, number];
  error?: string;
}

interface Golden {
  dataset: string;
  scipy: string;
  n: number;
  checksum: string;
  weightsChecksum?: string;
  cases: GoldenEntry[];
}

/** Points per curve in the goldens (POINTS in scripts/golden-scipy.py). */
const POINTS = 128;

const directory = join(import.meta.dirname, '../../golden/scipy');
const read = (dir: string) =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as Golden);
const goldens = read(directory);
const weightedGoldens = read(join(directory, 'weighted'));

/**
 * Where this plugin and scipy may disagree, each with its reason. A difference not listed
 * here fails, and so does an entry here that no longer differs.
 */
const ALL_EQUAL =
  'all values in the domain are equal: scipy rounds their covariance to a tiny positive number and draws a spike, this plugin gives no curve';
const ALLOWED: Record<string, string> = {'D25.domain': ALL_EQUAL};

/**
 * Datasets where scipy loses digits: it divides the values by the bandwidth before
 * subtracting them, and its covariance of values with a large mean and a small spread
 * drifts from the exact one. This plugin subtracts first and stays at the exact bandwidth
 * (checked against `exactBandwidth`); the curves agree to 1%.
 */
const IMPRECISE = new Set(['D26', 'D28']);

/** Relative tolerance of `y` (to the curve's peak), of `x` and of the bandwidth. */
const TOLERANCE = 1e-12;
/** Above 10^7 kernel evaluations the values are binned first (D18). */
const BINNED_TOLERANCE = 1e-4;
const IMPRECISE_TOLERANCE = 1e-2;

function options(entry: GoldenEntry, weights?: readonly number[]): DensityOptions {
  return {
    points: POINTS,
    curve: entry.name === 'normal' ? 'normal' : 'kde',
    bandwidth:
      entry.name === 'silverman' ? 'silverman' : entry.name === 'bandwidth' ? entry.h : 'scott',
    ...(entry.domain ? {domain: entry.domain} : {}),
    ...(weights ? {weights} : {})
  };
}

/** Number of distinct values inside the domain (all of them without one). */
function distinct(data: Float64Array, domain?: [number, number]): number {
  const [lo, hi] = domain ?? [-Infinity, Infinity];
  return new Set(data.filter((value) => value >= lo && value <= hi)).size;
}

function maxDifference(expected: number[], actual: number[]): number {
  return expected.reduce((max, value, i) => Math.max(max, Math.abs(value - actual[i])), 0);
}

/**
 * @param data - the dataset's valid values
 * @param values - its raw values, as computeDensity receives them
 */
function checkCase(
  golden: Golden,
  entry: GoldenEntry,
  data: Float64Array,
  values: readonly unknown[],
  weights?: readonly number[]
) {
  const key = `${golden.dataset}.${entry.name}`;
  const warnings: string[] = [];
  const result = computeDensity(values as ArrayLike<number | null>, {
    ...options(entry, weights),
    onWarn: (code) => warnings.push(code)
  });

  if (entry.error) {
    if (distinct(data, entry.domain) < 2) {
      // scipy fails on fewer than 2 distinct values; this plugin gives no curve.
      expect(result).toEqual({x: [], y: [], bandwidth: null});
      // A fixed bandwidth of 0 (the range of one value) also warns that it is invalid.
      expect(warnings).toContain('density-degenerate');
    } else {
      // scipy overflows (D27, values near 1e300); this plugin gives a finite curve.
      expect(result.x).toHaveLength(POINTS);
      expect(result.y.every((value) => Number.isFinite(value) && value >= 0)).toBe(true);
      expect(Math.max(...result.y)).toBeGreaterThan(0);
    }
    return;
  }
  if (key in ALLOWED) {
    expect(result.x, `${key} is allowed to differ but matches`).toEqual([]);
    return;
  }
  expect(warnings).toEqual([]);
  const x = entry.x ?? [];
  const y = entry.y ?? [];
  const peak = Math.max(...y);
  const tolerance = IMPRECISE.has(golden.dataset)
    ? IMPRECISE_TOLERANCE
    : data.length * POINTS > 1e7
      ? BINNED_TOLERANCE
      : TOLERANCE;
  expect(result.x).toHaveLength(POINTS);
  expect(maxDifference(x, result.x)).toBeLessThanOrEqual(TOLERANCE * Math.max(...x.map(Math.abs)));
  expect(maxDifference(y, result.y)).toBeLessThanOrEqual(tolerance * peak);
  if (entry.bandwidth === null || entry.bandwidth === undefined) {
    expect(result.bandwidth).toBeNull();
  } else if (!IMPRECISE.has(golden.dataset)) {
    expect(Math.abs((result.bandwidth ?? NaN) - entry.bandwidth)).toBeLessThanOrEqual(
      TOLERANCE * entry.bandwidth
    );
  }
  if (entry.exactBandwidth !== undefined) {
    expect(Math.abs((result.bandwidth ?? NaN) - entry.exactBandwidth)).toBeLessThanOrEqual(
      TOLERANCE * entry.exactBandwidth
    );
  }
}

describe('scipy parity', () => {
  it('has a golden file for every numeric and weighted dataset', () => {
    const ids = datasets()
      .map((dataset) => dataset.id)
      .filter((id) => id !== 'D01');
    expect(goldens.map((golden) => golden.dataset).sort()).toEqual(ids);
    expect(weightedGoldens.map((golden) => golden.dataset).sort()).toEqual(
      weightedDatasets()
        .map((dataset) => dataset.id)
        .sort()
    );
  });

  it('lists only differences that exist', () => {
    for (const key of Object.keys(ALLOWED)) {
      const [id, name] = key.split('.');
      const golden = goldens.find((candidate) => candidate.dataset === id);
      expect(golden?.cases.some((entry) => entry.name === name && !entry.error)).toBe(true);
    }
  });

  for (const golden of goldens) {
    describe(`${golden.dataset} (scipy ${golden.scipy})`, () => {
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
        it(entry.name, () => {
          checkCase(golden, entry, data, dataset.values);
        });
      }
    });
  }

  for (const golden of weightedGoldens) {
    describe(`${golden.dataset}, weighted (scipy ${golden.scipy})`, () => {
      const dataset = weightedDatasets().find((candidate) => candidate.id === golden.dataset);
      if (!dataset) {
        throw new Error(`no dataset ${golden.dataset}`);
      }
      const data = Float64Array.from(dataset.values);
      const weights = Float64Array.from(dataset.weights);

      it('is built from the same data', () => {
        expect({
          n: data.length,
          checksum: checksum(data),
          weightsChecksum: checksum(weights)
        }).toEqual({
          n: golden.n,
          checksum: golden.checksum,
          weightsChecksum: golden.weightsChecksum
        });
      });

      for (const entry of golden.cases) {
        it(entry.name, () => {
          checkCase(golden, entry, data, dataset.values, dataset.weights);
        });
      }
    });
  }
});
