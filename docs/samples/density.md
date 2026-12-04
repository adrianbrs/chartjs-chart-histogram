# Density curves

A `histogramDensity` dataset draws a smooth curve over a histogram. Name the histogram in its `source`, by index or by `id`; the curve reads that histogram's values and weights, spans its bins, and is scaled to its `stat`, so it follows the bars whatever they show. Register `HistogramDensityController` once, beside the histogram:

```js
import {
  HistogramDensityController,
  HistogramController,
  HistogramElement
} from 'chartjs-chart-histogram';

Chart.register(HistogramController, HistogramElement, HistogramDensityController);
```

The curve is a line: it takes every line option of Chart.js, such as `borderColor`, `borderWidth`, `borderDash` or `fill`. Its points are hidden. Chart.js draws the first dataset on top, so put the curve before the histogram, or give it a lower `order`. Chart.js colors datasets only when none has a color of its own: once the curve has a `borderColor`, give the bars theirs too.

## Kernel density estimate

By default the curve is a Gaussian kernel density estimate, as `scipy.stats.gaussian_kde` computes it. Over a count histogram it is multiplied by the number of values and the bin width, so the area under it equals the area of the bars.

<Example name="density-kde" />

<<< @/examples/density-kde.ts

## Normal curve

`curve: 'normal'` draws the normal distribution with the values' mean and standard deviation, to compare the data with it.

<Example name="density-normal" />

<<< @/examples/density-normal.ts

## Bandwidth

`bandwidth` sets how smooth the estimate is. `'scott'` (the default) and `'silverman'` pick it from the data, as scipy does; a number sets it in data units. A narrow bandwidth follows every bump of the data, a wide one blurs real features: here the two clusters merge at 8 minutes.

<Example name="density-bandwidth" />

<<< @/examples/density-bandwidth.ts

## Options

| Option      | Default      | Description                                                                |
| ----------- | ------------ | -------------------------------------------------------------------------- |
| `source`    |              | The histogram dataset to draw the curve of: an index, or a dataset `id`    |
| `curve`     | `'kde'`      | `'kde'` for a kernel density estimate, `'normal'` for the normal curve     |
| `bandwidth` | `'scott'`    | `'scott'`, `'silverman'`, or the kernel's standard deviation in data units |
| `kernel`    | `'gaussian'` | The kernel; `'gaussian'` is the only one                                   |
| `points`    | `512`        | Number of points on the curve                                              |

The curve is scaled by 1 for `stat: 'density'`, by the bin width _w_ for `'relative'`, by 100 _w_ for `'percent'`, and by _N_ _w_ for `'count'`, where _N_ is the total count (or weight) in the bins. No single factor fits a cumulative histogram, or bins of different widths with a stat other than `'density'`: the curve is then not drawn, and the console shows the warning `density-scale`. Fewer than two distinct values give no curve and the warning `density-degenerate`.

The same curve is available without a chart: see [`computeDensity`](../guide/core#density-curves).
