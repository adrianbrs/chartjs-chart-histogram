# chartjs-chart-histogram

[![CI](https://github.com/adrianbrs/chartjs-chart-histogram/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianbrs/chartjs-chart-histogram/actions/workflows/ci.yml)
[![Coverage Status](https://coveralls.io/repos/github/adrianbrs/chartjs-chart-histogram/badge.svg?branch=main)](https://coveralls.io/github/adrianbrs/chartjs-chart-histogram?branch=main)

A histogram chart type for [Chart.js](https://www.chartjs.org) 4: it bins raw values and draws the bars on the true bin edges of a numeric axis.

> **Status: work in progress.** The repository holds the project scaffolding only. The package is not on npm yet, and the `histogram` chart type still behaves as a bar chart. Nothing below is ready for use.

## Planned usage

```js
import {Chart, LinearScale, Tooltip} from 'chart.js';
import {HistogramController, HistogramElement} from 'chartjs-chart-histogram';

Chart.register(HistogramController, HistogramElement, LinearScale, Tooltip);

new Chart(ctx, {
  type: 'histogram',
  data: {
    datasets: [
      {
        label: 'Response time (ms)',
        data: [120, 145, 98, 210, 175, 132],
        bins: 'auto'
      }
    ]
  }
});
```

The binning will also be available on its own, without Chart.js:

```js
import {computeBins} from 'chartjs-chart-histogram/core';

const {edges, counts} = computeBins([120, 145, 98, 210, 175, 132]);
```

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE.md)
