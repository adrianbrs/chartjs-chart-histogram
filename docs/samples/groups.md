# Shared bins

Datasets with the same `binGroup` share their bin edges, computed from all their values, so the bars line up and can be compared bin by bin. The first dataset of the group sets the binning options; each dataset keeps its own `stat`. Hiding a dataset with the legend does not move the others' bars.

## Two releases compared

<Example name="group" />

<<< @/examples/group.ts

## Stacked

Because shared bins line up, their bars can be stacked with Chart.js's `stacked` scale option.

<Example name="stacked" />

<<< @/examples/stacked.ts
