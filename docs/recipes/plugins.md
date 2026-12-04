# Other plugins

A histogram is a Chart.js chart, so the community plugins work with it. Three of the most used ones are below; each is tested with this plugin.

## Data labels

[chartjs-plugin-datalabels](https://chartjs-plugin-datalabels.netlify.app) writes a label on each bar. By default the label is `dataset.data[index]`, which in a histogram is one of the raw values, not the bin. Give it a `formatter` that reads the bin from [`getBins`](../api/#getbins), and a `display` that skips empty bins:

<Example name="datalabels" />

<<< @/examples/datalabels.ts

The value is the one the bar shows, so it follows `stat` and `cumulative`. For a percentage, format it in the `formatter`, for example `` `${value.toFixed(1)}%` ``.

## Annotations

[chartjs-plugin-annotation](https://www.chartjs.org/chartjs-plugin-annotation/) places lines, boxes and labels at data values. The bin axis is a linear scale, so `value`, `xMin` and `xMax` are values in your data's unit, not bin numbers:

<Example name="annotation" />

<<< @/examples/annotation.ts

## Zoom and pan

[chartjs-plugin-zoom](https://www.chartjs.org/chartjs-plugin-zoom/) zooms and pans the scales. Zooming changes the view, not the bins: the bars keep their edges. Scroll on the chart to zoom, and drag to pan:

<Example name="zoom" />

<<< @/examples/zoom.ts
