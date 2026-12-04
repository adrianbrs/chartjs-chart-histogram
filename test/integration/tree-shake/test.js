// Bundling only the core entry pulls in no Chart.js: the core stays usable without it.
import assert from 'node:assert/strict';
import resolve from '@rollup/plugin-node-resolve';
import {rollup} from 'rollup';

const bundle = await rollup({
  input: new URL('entry.js', import.meta.url).pathname,
  plugins: [resolve()],
  onwarn(warning) {
    throw new Error(warning.message);
  }
});
const {output} = await bundle.generate({format: 'esm'});
await bundle.close();
const code = output[0].code;

assert.ok(!/chart\.js/u.test(output[0].imports.join(' ')), 'imports chart.js');
assert.ok(!code.includes('Chart'), 'contains Chart.js code');
assert.ok(code.includes('computeBins'), 'lost computeBins');
console.log(`tree-shake: ok, ${String(code.length)} bytes`);
