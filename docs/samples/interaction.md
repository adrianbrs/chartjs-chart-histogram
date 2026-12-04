# Tooltips and interaction

Hover anywhere along a bin, at any height: the histogram's `'bin'` interaction mode selects the bin under the pointer. The tooltip shows the bin's range and its value. Tooltip callbacks receive the bin as `item.parsed`.

<Example name="tooltip" />

<<< @/examples/tooltip.ts
