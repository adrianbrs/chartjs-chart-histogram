import {readFileSync} from 'node:fs';
import process from 'node:process';
import resolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import {dts} from 'rollup-plugin-dts';
import {swc} from 'rollup-plugin-swc3';

const {name, version, homepage, author} = JSON.parse(readFileSync('./package.json', 'utf8'));

// SOURCE_DATE_EPOCH keeps the year, and so the build, reproducible.
const year = new Date(
  process.env.SOURCE_DATE_EPOCH ? Number(process.env.SOURCE_DATE_EPOCH) * 1000 : Date.now()
).getFullYear();

const banner = `/*!
 * ${name} v${version}
 * ${homepage}
 * (c) ${year} ${author}
 * Released under the MIT License
 * Includes code from d3-array and quickselect (ISC) and NumPy (BSD-3-Clause):
 * see THIRD-PARTY-NOTICES.md
 */`;

// Chart.js is a peer dependency: never bundled.
const external = ['chart.js', 'chart.js/helpers'];
const globals = {'chart.js': 'Chart', 'chart.js/helpers': 'Chart.helpers'};

const entries = {index: 'src/index.ts', core: 'src/core/index.ts'};

const plugins = (minify) => [
  resolve({extensions: ['.js', '.ts']}),
  // Same compiler settings as Chart.js.
  swc({
    jsc: {parser: {syntax: 'typescript'}, target: 'es2022'},
    module: {type: 'es6'},
    sourceMaps: true
  }),
  minify && terser({format: {preamble: banner}})
];

const umd = (file, minify) => ({
  input: 'src/index.umd.ts',
  external,
  plugins: plugins(minify),
  output: {
    name: 'ChartHistogram',
    file,
    format: 'umd',
    globals,
    banner: minify ? undefined : banner,
    indent: false,
    sourcemap: true
  }
});

// One declaration file per entry and per module system, each self-contained.
const types = (entry) => ({
  input: entries[entry],
  external,
  plugins: [dts()],
  output: [
    {file: `dist/${entry}.d.ts`, format: 'es'},
    {file: `dist/${entry}.d.cts`, format: 'es'}
  ]
});

export default [
  // ES modules: dist/index.js, dist/core.js
  {
    input: entries,
    external,
    plugins: plugins(false),
    output: {
      dir: 'dist',
      entryFileNames: '[name].js',
      chunkFileNames: 'chunks/[name].js',
      format: 'esm',
      banner,
      indent: false,
      sourcemap: true
    }
  },
  // CommonJS: dist/index.cjs, dist/core.cjs
  {
    input: entries,
    external,
    plugins: plugins(false),
    output: {
      dir: 'dist',
      entryFileNames: '[name].cjs',
      chunkFileNames: 'chunks/[name].cjs',
      format: 'commonjs',
      banner,
      indent: false,
      sourcemap: true
    }
  },
  // UMD, for a script tag
  umd('dist/chartjs-chart-histogram.umd.js', false),
  umd('dist/chartjs-chart-histogram.umd.min.js', true),
  // Type declarations
  types('index'),
  types('core')
];
