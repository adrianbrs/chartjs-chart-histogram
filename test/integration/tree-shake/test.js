// Bundling only the core entry pulls in no Chart.js: the core stays usable without it.
// Bundling only the histogram chart type leaves out the density curve and the selection
// plugin: charts that do not use them pay nothing for them.
import assert from 'node:assert/strict';
import resolve from '@rollup/plugin-node-resolve';
import {rollup} from 'rollup';

async function bundle(entry, external = []) {
  const build = await rollup({
    input: new URL(entry, import.meta.url).pathname,
    external,
    plugins: [resolve()],
    onwarn(warning) {
      throw new Error(warning.message);
    }
  });
  const {output} = await build.generate({format: 'esm'});
  await build.close();
  return output[0];
}

const core = await bundle('entry.js');
assert.ok(!/chart\.js/u.test(core.imports.join(' ')), 'imports chart.js');
assert.ok(!core.code.includes('Chart'), 'contains Chart.js code');
assert.ok(core.code.includes('computeBins'), 'lost computeBins');
console.log(`tree-shake: core ok, ${String(core.code.length)} bytes`);

const histogram = await bundle('entry-histogram.js', ['chart.js', 'chart.js/helpers']);
assert.ok(histogram.code.includes("'histogram'"), 'lost the histogram controller');
assert.ok(!histogram.code.includes("id: 'histogramSelection'"), 'contains the selection plugin');
assert.ok(
  !histogram.code.includes('HistogramDensityController'),
  'contains the density controller'
);
assert.ok(!histogram.code.includes('computeDensity'), 'contains computeDensity');
console.log(`tree-shake: histogram ok, ${String(histogram.code.length)} bytes`);
