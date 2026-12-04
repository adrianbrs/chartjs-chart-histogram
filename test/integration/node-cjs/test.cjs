// The CommonJS entries load with require.
const assert = require('node:assert/strict');
const {Chart} = require('chart.js');
const {HistogramController, HistogramElement, computeBins} = require('chartjs-chart-histogram');
const core = require('chartjs-chart-histogram/core');

Chart.register(HistogramController, HistogramElement);
assert.equal(Chart.registry.getController('histogram'), HistogramController);
assert.deepEqual(computeBins([1, 2, 3, 4], {bins: 2}).counts, [2, 2]);
assert.deepEqual(core.computeBins([1, 2, 3, 4], {bins: 2}).edges, [1, 2.5, 4]);
console.log('node-cjs: ok');
