// Setup of the browser specs (the `browser` project of vitest.config.ts): Chart.js with
// every built-in component, the histogram chart type, and the Chart.js test helpers.
import {Chart, registerables} from 'chart.js';
import {setup} from 'chartjs-test-utils';
import {HistogramController, HistogramElement} from '../src/index.js';

Chart.register(...registerables, HistogramController, HistogramElement);

// Registers the matchers, forces devicePixelRatio to 1 and destroys every chart after
// each test.
setup({Chart});
