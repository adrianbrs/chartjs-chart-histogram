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

## Right-closed bins

Hover the bars to see the brackets: `[1, 2]`, `(2, 3]`, ...

<Example name="closed-right" />

<<< @/examples/closed-right.ts
