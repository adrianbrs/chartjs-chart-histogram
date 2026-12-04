// A histogram renders on a node-canvas canvas, with no DOM, and exports a PNG.
import assert from 'node:assert/strict';
import {createCanvas} from 'canvas';
import {Chart, registerables} from 'chart.js';
import {HistogramController, HistogramElement, getBins} from 'chartjs-chart-histogram';

Chart.register(...registerables, HistogramController, HistogramElement);

const canvas = createCanvas(400, 200);
const chart = new Chart(canvas, {
  type: 'histogram',
  data: {datasets: [{data: [1, 2, 2, 3, 3, 3, 4, 4, 5], bins: 4}]},
  options: {animation: false, responsive: false, events: []}
});

assert.deepEqual(getBins(chart, 0).counts, [1, 2, 3, 3]);
const png = canvas.toBuffer('image/png');
assert.deepEqual([...png.subarray(1, 4)], [0x50, 0x4e, 0x47]);
assert.ok(chart.toBase64Image().startsWith('data:image/png;base64,'));
// Some bar pixels are drawn: the canvas is not blank.
const pixels = canvas.getContext('2d').getImageData(0, 0, 400, 200).data;
assert.ok(
  pixels.some((value, i) => i % 4 === 3 && value > 0),
  'nothing was drawn'
);
chart.destroy();
console.log('node-canvas: ok');
