// Speed of the binning core, in Node: `pnpm bench`. Reported, never failing the build. The
// results go to bench.json, which the compat workflow keeps as an artifact. Targets from
// the plan: 1e6 values with the 'auto' rule under 100 ms; 1e7 values in a fixed count
// under 1 s.
import {writeFileSync} from 'node:fs';
import {afterAll, test} from 'vitest';
import {computeBins} from '../../src/core/index.js';
import {normal, random} from '../data/datasets.js';

const million = normal(1, 1e6, 50, 12);
const tenMillion = new Float64Array(1e7);
const next = random(2);
for (let i = 0; i < tenMillion.length; i++) {
  tenMillion[i] = next() * 1000;
}
const withGaps = million.map((value, i) => (i % 10 === 0 ? null : value));
const thousandEdges = Array.from({length: 1001}, (_, i) => i / 10);

/** Mean and 99th percentile in milliseconds, with the plan's target where it has one. */
const results: Record<string, {mean: number; p99: number; samples: number; target?: number}> = {};

const cases: [name: string, run: () => unknown, target?: number][] = [
  ['1e6 normal values, auto', () => computeBins(million), 100],
  ['1e6 normal values, fd', () => computeBins(million, {bins: 'fd'})],
  ['1e6 values, 10% null, auto', () => computeBins(withGaps)],
  ['1e6 values, 50 bins, density', () => computeBins(million, {bins: 50, stat: 'density'})],
  ['1e6 values, 1,000 explicit edges', () => computeBins(million, {bins: thousandEdges})],
  ['1e7 values, 50 bins', () => computeBins(tenMillion, {bins: 50}), 1000]
];

test.for(cases)('%s', async ([name, run, target], {bench}) => {
  const result = await bench(name, run).run({time: 2000, iterations: 5});
  results[name] = {
    mean: result.latency.mean,
    p99: result.latency.p99,
    samples: result.latency.samplesCount,
    ...(target === undefined ? {} : {target})
  };
});

afterAll(() => {
  console.table(results);
  writeFileSync('bench.json', `${JSON.stringify(results, null, 2)}\n`);
});
