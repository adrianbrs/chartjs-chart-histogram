// Entry of the UMD bundle, loaded with a script tag after Chart.js: it registers the
// chart types on the global `Chart`. The ESM and CommonJS entries register nothing. The
// selection plugin stays opt-in: register `ChartHistogram.HistogramSelection` to use it.
import {Chart} from 'chart.js';
import {HistogramDensityController, HistogramController, HistogramElement} from './index.js';

Chart.register(HistogramController, HistogramElement, HistogramDensityController);

export * from './index.js';
