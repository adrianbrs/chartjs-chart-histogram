# API reference

The package has two entry points:

| Import                         | Contents                                               |
| ------------------------------ | ------------------------------------------------------ |
| `chartjs-chart-histogram`      | The chart type, its element, helpers and `computeBins` |
| `chartjs-chart-histogram/core` | `computeBins` and its types only; no Chart.js          |

Both ship as ES modules and CommonJS, with TypeScript declarations. A UMD build for script tags is at `dist/chartjs-chart-histogram.umd.min.js`; it registers the chart type when it loads and exposes the exports on the global `ChartHistogram`.

## HistogramController

The `histogram` chart type. Register it with its element:

```js
Chart.register(HistogramController, HistogramElement);
```

It extends Chart.js's `BarController`. Its dataset options are listed in [Options](../guide/options). Charts of type `histogram` get these defaults:

- The index axis (`x`, or `y` with `indexAxis: 'y'`) is a `linear` scale that ends on the outer bin edges, and the value axis is a `linear` scale from zero.
- `interaction: {mode: 'bin', intersect: false}`.
- Tooltip callbacks that show each bin's range as the title and its value in the body, and prefix each line with its own range when the items' ranges differ.

## HistogramElement

The bar of a histogram. It draws like a `BarElement`, takes the same options under `options.elements.histogram`, and is hit anywhere along its bin, at any height. An empty bin is never hit.

## getBins

```ts
function getBins(chart: Chart, datasetIndex: number): BinResult | undefined;
```

The result of the latest binning of a histogram dataset: see [the result](../guide/core#the-result). `undefined` when the dataset is not a histogram or has not been drawn yet.

```js
const {edges, counts, dropped} = getBins(chart, 0);
```

## computeBins

```ts
function computeBins(values: ArrayLike<number | null | undefined>, options?: BinOptions): BinResult;
```

Bins values without a chart. See [Binning without a chart](../guide/core).

## binEdgeTicks

```ts
function binEdgeTicks(scale: Scale): void;
```

A scale callback that puts one tick on every bin edge of the first visible histogram dataset on that scale. Use it with explicit or unequal edges, where round-number ticks would fall inside bins:

```js
options: {
  scales: {
    x: {
      afterBuildTicks: binEdgeTicks;
    }
  }
}
```

<Example name="ticks" />

### BinEdgeTicksPlugin

The same as a plugin, for several scales or several charts. Register it, then name the scales:

```js
Chart.register(BinEdgeTicksPlugin);

options: {
  plugins: {
    binEdgeTicks: {
      scales: ['x'];
    }
  }
}
```

## The `bin` interaction mode

Registering `HistogramController` adds the interaction mode `'bin'`: in each visible histogram dataset, the bin under the pointer along the index axis, at any height. It is the default of `histogram` charts. In a chart of another type that contains histogram datasets, set it yourself:

```js
options: {interaction: {mode: 'bin', intersect: false}}
```

## Types

| Type                              | What it is                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `HistogramDatasetOptions`         | Every option of a histogram dataset                                                                              |
| `HistogramOptions`                | The binning options of a histogram dataset, without the bar options                                              |
| `HistogramDataPoint`              | One entry of `data`: a number, a string, `null`, an object, an `[x, y]` pair, or a `HistogramRecord`             |
| `HistogramRecord`                 | A pre-binned record, `{x0, x1, y}`                                                                               |
| `HistogramBin`                    | A bin as Chart.js sees it: `parsed` in tooltips and `raw` in scriptable contexts. `{x, y, x0, x1, count, index}` |
| `BinsComputedEvent`               | What `onBinsComputed` receives: a `BinResult` plus `chart` and `datasetIndex`                                    |
| `BinOptions`                      | The options of `computeBins`                                                                                     |
| `BinResult`                       | The result of a binning                                                                                          |
| `BinCountContext`                 | What a `bins` function receives: `{values, count, min, max}`                                                     |
| `Rule`, `RuleName`                | The rule names `bins` accepts, and the short names results report                                                |
| `Stat`, `Closed`, `Cumulative`    | The values of `stat`, `closed` and `cumulative`                                                                  |
| `WarningCode`, `ChartWarningCode` | The [warning](../guide/warnings) codes of `computeBins`, and of the chart                                        |
| `BinEdgeTicksOptions`             | The options of `BinEdgeTicksPlugin`                                                                              |

Importing the package also adds the `histogram` type to Chart.js's TypeScript types, so `ChartConfiguration<'histogram'>` and `ChartDataset<'histogram'>` know every option, and adds an optional `id` to every dataset.
