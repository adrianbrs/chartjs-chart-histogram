import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {computeBins} from '../../../src/core/index.js';
import {checksum, weightedDatasets} from '../../data/datasets.js';
import {expectEdges} from '../helpers.js';

interface WeightedEntry {
  name: string;
  bins: number | number[];
  edges: number[];
  counts: number[];
}

interface WeightedGolden {
  dataset: string;
  numpy: string;
  n: number;
  checksum: string;
  weightsChecksum: string;
  cases: WeightedEntry[];
}

const directory = join(import.meta.dirname, '../../golden/numpy/weighted');
const goldens = readdirSync(directory)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(directory, file), 'utf8')) as WeightedGolden);

/**
 * numpy sums the weights of explicit edges through sorted cumulative sums, and this
 * plugin adds them in input order: the sums differ by rounding only.
 */
const COUNT_TOLERANCE = 1e-12;

describe('numpy parity with weights', () => {
  it('has a golden file for every weighted dataset', () => {
    expect(goldens.map((golden) => golden.dataset).sort()).toEqual(
      weightedDatasets()
        .map((dataset) => dataset.id)
        .sort()
    );
  });

  for (const golden of goldens) {
    describe(`${golden.dataset} (numpy ${golden.numpy})`, () => {
      const dataset = weightedDatasets().find((candidate) => candidate.id === golden.dataset);
      if (!dataset) {
        throw new Error(`no weighted dataset ${golden.dataset}`);
      }

      it('is built from the same data', () => {
        expect({
          n: dataset.values.length,
          checksum: checksum(Float64Array.from(dataset.values)),
          weightsChecksum: checksum(Float64Array.from(dataset.weights))
        }).toEqual({
          n: golden.n,
          checksum: golden.checksum,
          weightsChecksum: golden.weightsChecksum
        });
      });

      for (const entry of golden.cases) {
        it(entry.name, () => {
          const warnings: string[] = [];
          const result = computeBins(dataset.values, {
            bins: entry.bins,
            weights: dataset.weights,
            onWarn: (code) => warnings.push(code)
          });
          expect(warnings).toEqual([]);
          expectEdges(result.edges, entry.edges);
          const total = entry.counts.reduce((sum, count) => sum + count, 0);
          expect(result.counts).toHaveLength(entry.counts.length);
          entry.counts.forEach((count, i) => {
            expect(Math.abs(result.counts[i] - count), `bin ${String(i)}`).toBeLessThanOrEqual(
              COUNT_TOLERANCE * total
            );
          });
        });
      }
    });
  }
});
