# Ticks

The bin axis ends exactly on the first and last bin edges. Its ticks are round values inside that range: on an axis from 134.7 to 195.5, they are 140, 150, …, 190. The outer edges get no label of their own, so no label lands on top of another.

Chart.js's own ticks come back when you set `ticks.stepSize` or `ticks.count` on the axis, when you set `bounds: 'ticks'` (the axis then grows to round values outside the bins), or when you give the axis an `afterBuildTicks` callback of your own.

## Ticks on bin edges

Round-number ticks fall inside bins when the edges are not round. `binEdgeTicks` puts one tick on every edge instead. See also `BinEdgeTicksPlugin` in the [API](../api/#binedgeticksplugin).

<Example name="ticks" />

<<< @/examples/ticks.ts
