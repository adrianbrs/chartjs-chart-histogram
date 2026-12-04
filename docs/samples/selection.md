# Selecting bins

The `HistogramSelection` plugin selects bins with the pointer. It is a separate, opt-in plugin: charts that do not use it do not load it. Register it for every chart, or list it in the `plugins` of one chart:

```js
import {HistogramSelection} from 'chartjs-chart-histogram';

Chart.register(HistogramSelection);
// or: new Chart(canvas, {type: 'histogram', data, plugins: [HistogramSelection]});
```

The plugin changes no colour by itself. Each bar's scriptable context has `selected`, so a scriptable option styles the selection: `backgroundColor: (ctx) => (ctx.selected ? a : b)`. `onSelect` receives the selection after each change:

```js
{datasetIndex: 0, start: 160, end: 175, bins: [4, 5, 6], total: 212}
```

`start` and `end` are the outer edges of the selected bins, `bins` their indices and `total` their summed count (or weight). It receives `null` when the selection is cleared, also when an update changes the bin edges, since the old indices would point at other ranges.

## Click to select

In the default mode, `'bin'`, a click selects the bin under the pointer, at any height above or below its bar. Shift-click adds a bin or removes it. A click outside every bin clears the selection.

<Example name="selection-bins" />

<<< @/examples/selection-bins.ts

## Drag a range

With `mode: 'range'`, a drag along the bin axis selects every bin it touches, snapped outward to their edges, and shades the band behind the bars; a click clears it. `modifierKey` makes only drags with that key held select, which leaves plain drags to another plugin. Here a plain drag zooms with [chartjs-plugin-zoom](https://www.chartjs.org/chartjs-plugin-zoom/), and a shift-drag selects.

<Example name="selection-range" />

<<< @/examples/selection-range.ts

## Options

Under `options.plugins.histogramSelection`:

| Option            | Default                      | Description                                                                                 |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------------------------- |
| `mode`            | `'bin'`                      | `'bin'`: click and shift-click select bins. `'range'`: a drag selects a range               |
| `modifierKey`     | `null`                       | In `'range'` mode, `'shift'`, `'ctrl'`, `'alt'` or `'meta'`: only drags with it held select |
| `backgroundColor` | `'rgba(128, 128, 128, 0.2)'` | The colour of the band behind the selected bins in `'range'` mode                           |
| `onSelect`        | `null`                       | `(selection, chart) => void`, called after each change                                      |

`histogramSelection: false` turns the plugin off for one chart. The selection belongs to one histogram dataset: the one drawn on top that has a bar under the pointer.
