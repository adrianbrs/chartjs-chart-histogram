/**
 * Writes the numeric datasets D02 to D28, and the weighted ones under `weighted/`, as raw
 * little-endian float64 files, for `scripts/golden-numpy.py`. Run by hand when a dataset
 * changes, never in CI:
 *
 *   node --experimental-strip-types scripts/datasets.ts <directory>
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {datasets, numeric, weightedDatasets} from '../test/data/datasets.ts';

const directory = process.argv[2];
if (!directory) {
  throw new Error('usage: node --experimental-strip-types scripts/datasets.ts <directory>');
}
mkdirSync(directory, {recursive: true});

for (const dataset of datasets()) {
  if (dataset.id === 'D01') {
    continue;
  }
  const data = numeric(dataset);
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  writeFileSync(join(directory, `${dataset.id}.f64`), bytes);
  writeFileSync(
    join(directory, `${dataset.id}.json`),
    JSON.stringify({cases: dataset.cases ?? []})
  );
}

// Weighted datasets: values and weights as two float64 files, and the explicit edges.
const weighted = join(directory, 'weighted');
mkdirSync(weighted, {recursive: true});
for (const dataset of weightedDatasets()) {
  for (const [suffix, list] of [
    ['f64', dataset.values],
    ['weights.f64', dataset.weights]
  ] as const) {
    const data = Float64Array.from(list);
    writeFileSync(
      join(weighted, `${dataset.id}.${suffix}`),
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    );
  }
  writeFileSync(join(weighted, `${dataset.id}.json`), JSON.stringify({edges: dataset.edges}));
}
