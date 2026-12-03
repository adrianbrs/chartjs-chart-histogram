// Entry of the UMD bundle, loaded with a script tag after Chart.js: it registers the
// chart type on the global `Chart`. The ESM and CommonJS entries register nothing.
import {Chart} from 'chart.js';
import {HistogramController, HistogramElement} from './index.js';

Chart.register(HistogramController, HistogramElement);

export * from './index.js';
