# Basic

Pass raw values; the bins are chosen by the `'auto'` rule. These samples show three common shapes of data.

## Normal data

Heights of 500 adults: one peak, symmetric.

<Example name="basic" />

<<< @/examples/basic.ts

## Skewed data

Response times bunch up on the left and have a long tail on the right. Doane's rule adds bins for skewed data.

<Example name="basic-skewed" />

<<< @/examples/basic-skewed.ts

## Two clusters

With bins narrow enough, both peaks show. Too wide, and they merge into one.

<Example name="basic-bimodal" />

<<< @/examples/basic-bimodal.ts

## Empty bins

A bin with no values has no bar but keeps its place, so gaps in the data show as gaps in the chart.

<Example name="empty-bins" />

<<< @/examples/empty-bins.ts
