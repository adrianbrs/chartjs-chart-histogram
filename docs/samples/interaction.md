# Tooltips and interaction

Hover anywhere along a bin, at any height: the histogram's `'bin'` interaction mode selects the bin under the pointer. The tooltip shows the bin's range and its value. Tooltip callbacks receive the bin as `item.parsed`.

<Example name="tooltip" />

<<< @/examples/tooltip.ts

## When the bins change

`onBinsComputed` is called with the bins each time the dataset is binned: when the chart is created, and on every update. Use it to show the bins elsewhere on the page, or to log them. [`getBins`](../api/#getbins) reads the same result at any time.

<Example name="bins-computed" />

<<< @/examples/bins-computed.ts
