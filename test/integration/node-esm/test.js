// The ESM entries load in Node with no DOM, and the controller registers.
import assert from 'node:assert/strict';
import {Chart} from 'chart.js';
import {HistogramController, HistogramElement, computeBins, getBins} from 'chartjs-chart-histogram';
import {computeBins as coreComputeBins} from 'chartjs-chart-histogram/core';

Chart.register(HistogramController, HistogramElement);
assert.equal(Chart.registry.getController('histogram'), HistogramController);
assert.equal(typeof getBins, 'function');
assert.deepEqual(computeBins([1, 2, 3, 4], {bins: 2}).counts, [2, 2]);
assert.deepEqual(coreComputeBins([1, 2, 3, 4], {bins: 2}).edges, [1, 2.5, 4]);
console.log('node-esm: ok');
