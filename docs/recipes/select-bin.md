# Selecting a bin

Chart.js passes the elements under the pointer to `onClick`. In a histogram, the `'bin'` interaction mode makes that the bin under the pointer, at any height, so a click anywhere above a short bar still selects it. A scriptable `backgroundColor` then fades the other bins, and `getBins` gives the selected bin's range and count.

<Example name="select-bin" />

<<< @/examples/select-bin.ts
