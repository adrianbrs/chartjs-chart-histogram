# chartjs-chart-histogram

[![npm version](https://img.shields.io/npm/v/chartjs-chart-histogram)](https://www.npmjs.com/package/chartjs-chart-histogram)
[![npm downloads](https://img.shields.io/npm/dm/chartjs-chart-histogram)](https://www.npmjs.com/package/chartjs-chart-histogram)
[![License](https://img.shields.io/npm/l/chartjs-chart-histogram)](LICENSE.md)
[![CI](https://github.com/adrianbrs/chartjs-chart-histogram/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianbrs/chartjs-chart-histogram/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/adrianbrs/chartjs-chart-histogram/badge.svg?branch=main)](https://coveralls.io/github/adrianbrs/chartjs-chart-histogram?branch=main)

A histogram chart type for [Chart.js](https://www.chartjs.org) 4. Give it raw values: it picks the bins, counts the values in each, and draws every bar on its true bin edges on a numeric axis.

**[Documentation](https://cerbaro.dev/chartjs-chart-histogram/)** · [Samples](https://cerbaro.dev/chartjs-chart-histogram/samples/basic) · [Options](https://cerbaro.dev/chartjs-chart-histogram/guide/options) · [API](https://cerbaro.dev/chartjs-chart-histogram/api/)

![Two histogram charts. Left: bins of different widths with a kernel density curve, a dashed normal fit and a selected range of bins. Right: two overlaid datasets on shared bins in percent, each with its own density curve.](docs/public/showcase.png)

## Features

- **Bins you can trust.** The `sqrt`, `sturges`, `rice`, `scott`, `fd`, `doane` and `auto` rules give the same edges as numpy, checked against numpy's own output. Or set a count, a width, a start, a domain, or the edges yourself.
- **Bars on the real edges.** The x axis is linear. Bins of different widths get bars of different widths, empty bins keep their place, and the pointer selects the bin under it.
- **Counts, shares and densities.** `stat: 'count'`, `'relative'`, `'percent'` or `'density'`, forward or reverse `cumulative`, and optional `weights`.
- **Several datasets.** Overlay histograms, share bins with `binGroup`, stack them, bin the values of another dataset with `source`, draw bins counted elsewhere, or mix in a line.
- **Density curves.** A `histogramDensity` dataset draws a kernel density estimate (matching scipy's `gaussian_kde`) or a normal curve over a histogram, scaled to its bars.
- **Bin selection.** The opt-in `HistogramSelection` plugin selects bins by click, shift-click or a dragged range, and styles them through the `selected` context flag.
- **Headless binning.** `computeBins` and `computeDensity` work without Chart.js and without a DOM, from `chartjs-chart-histogram/core`.
- **Typed and tested.** Written in TypeScript with no runtime dependencies. Tested in Node, Chromium, Firefox and WebKit.

## Install

```sh
npm install chart.js chartjs-chart-histogram
```

It needs Chart.js 4.0.1 or later, and TypeScript 4.7 or later for the types.

## Usage

```js
import {Chart, registerables} from 'chart.js';
import {HistogramController, HistogramElement} from 'chartjs-chart-histogram';

Chart.register(...registerables, HistogramController, HistogramElement);

new Chart(document.getElementById('chart'), {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Response time (ms)',
        data: [120, 145, 98, 210, 175, 132, 160, 141, 199, 87],
        bins: 'auto'
      }
    ]
  }
});
```

There are no labels to set. `bins` takes a rule name, a count or the edges:

```js
{data: values, bins: 20}                  // 20 equal bins
{data: values, bins: 'fd'}                // the Freedman-Diaconis rule
{data: values, binWidth: 5, binStart: 0}  // bins of width 5 from 0
{data: values, bins: [0, 10, 50, 100]}    // these exact edges
```

From a CDN, load Chart.js first; the plugin registers itself and is available as `ChartHistogram`:

```html
<script src="https://cdn.jsdelivr.net/npm/chart.js@4"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-chart-histogram@1"></script>
```

The binning is also available on its own, without Chart.js:

```js
import {computeBins} from 'chartjs-chart-histogram/core';

const {edges, counts} = computeBins([120, 145, 98, 210, 175, 132]);
```

See the [documentation](https://cerbaro.dev/chartjs-chart-histogram/) for every option, the binning rules, and samples of each feature.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE.md)
