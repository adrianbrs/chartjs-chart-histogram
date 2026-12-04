# Choosing bins

Four ways to set the bins. [Choosing bins](../guide/bins) in the guide explains when to use which.

## A rule

<Example name="bins-rules" />

<<< @/examples/bins-rules.ts

## A count

<Example name="bins-count" />

<<< @/examples/bins-count.ts

## A width

<Example name="bins-width" />

<<< @/examples/bins-width.ts

## Explicit edges

Edges may have different widths. Use `stat: 'density'` with them, so that bar areas stay proportional to counts.

<Example name="bins-edges" />

<<< @/examples/bins-edges.ts

## A domain

<Example name="bins-domain" />

<<< @/examples/bins-domain.ts

## A function

<Example name="bins-function" />

<<< @/examples/bins-function.ts

## A cap on the bin count

`maxBins`, 1000 by default, guards against a width or a rule that asks for far too many bins. Above it, the bins become `maxBins` equal bins and the console shows the warning `max-bins`.

<Example name="max-bins" />

<<< @/examples/max-bins.ts

## A logarithmic axis

The bin axis can be logarithmic. A rule or a width gives bins of equal width in values, which look narrow at the right of a log axis; edges that are equal steps on the axis look even. See [the FAQ](../guide/faq#can-i-use-a-time-or-logarithmic-axis).

<Example name="log-axis" />

<<< @/examples/log-axis.ts

## Right-closed bins

Hover the bars to see the brackets: `[1, 2]`, `(2, 3]`, ...

<Example name="closed-right" />

<<< @/examples/closed-right.ts
