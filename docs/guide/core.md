# Binning without a chart

`computeBins` is the binning that the chart type uses, available on its own. It has no dependency on Chart.js and needs no DOM, so it runs in Node, in a worker, or on a server. Import it from the `core` entry to keep Chart.js out of your bundle:

```js
import {computeBins} from 'chartjs-chart-histogram/core';

const result = computeBins([1, 2, 2, 3, 3, 3, 4, 4, 5], {bins: 4});
// {
//   edges:   [1, 2, 3, 4, 5],
//   counts:  [1, 2, 3, 3],
//   values:  [1, 2, 3, 3],
//   width:   1,
//   rule:    'count',
//   dropped: 0
// }
```

It takes the same binning options as a histogram dataset: `bins`, `binWidth`, `binStart`, `domain`, `closed`, `maxBins`, `stat`, `cumulative` and `weights`. `weights` must be an array here, one weight per value.

## The result

| Field     | Type               | Description                                                                                                                      |
| --------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `edges`   | `number[]`         | The bin edges in increasing order: one more than the number of bins. Empty when no value was binned                              |
| `counts`  | `number[]`         | The number of values in each bin, or the sum of their weights                                                                    |
| `values`  | `number[]`         | What each bar shows: the counts after `stat` and `cumulative`                                                                    |
| `width`   | `number` \| `null` | The common bin width, or `null` when the widths differ                                                                           |
| `rule`    | `string`           | How the bins were chosen: a rule name, `'count'`, `'width'`, `'edges'`, `'custom'` (a function) or `'records'` (pre-binned data) |
| `dropped` | `number`           | How many entries are in no bin: invalid, out of range, or with an invalid weight                                                 |

Bin `i` runs from `edges[i]` to `edges[i + 1]`.

## Warnings

`computeBins` never throws on bad input. Each problem falls back to a valid setting and is reported with a code and a message, by default through `console.warn`. Pass `onWarn` to handle them yourself:

```js
computeBins(values, {
  bins: -3,
  onWarn(code, message) {
    // code: 'invalid-bins'
  }
});
```

[Warnings](./warnings) lists every code.

## Edges you can rely on

- The first edge is the smallest value (or `binStart`, or `domain[0]`) exactly, and the last edge is the largest value (or `domain[1]`) exactly, so no value is lost to rounding at the ends.
- Inner edges are computed as `start + i × step`, never as a running sum, and rounding noise such as `0.30000000000000004` is removed: you get `0.3`.
- A value that lies exactly on an inner edge goes to the bin on its right (or its left with `closed: 'right'`).
- When all values are equal, there is one bin centered on them, of width 1 or of `binWidth`.
