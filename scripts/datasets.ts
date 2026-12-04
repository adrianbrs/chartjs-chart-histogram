/**
 * Writes the numeric datasets D02 to D28 as raw little-endian float64 files, for
 * `scripts/golden-numpy.py`. Run by hand when a dataset changes, never in CI:
 *
 *   node --experimental-strip-types scripts/datasets.ts <directory>
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {datasets, numeric} from '../test/data/datasets.ts';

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
