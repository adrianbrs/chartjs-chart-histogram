# Styling

Histogram bars take every bar option of Chart.js, scriptable as usual.

## Colors and borders

<Example name="styling" />

<<< @/examples/styling.ts

## Gap

`gap` leaves space between bars. The bins still touch; only the bars are narrower.

<Example name="gap" />

<<< @/examples/gap.ts

## Colors by bin

In scriptable options, `context.raw` is the bin, with its edges `x0` and `x1`, its `count` and its `index`.

<Example name="scriptable" />

<<< @/examples/scriptable.ts
