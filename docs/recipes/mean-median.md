# Mean and median lines

Mark the mean and the median with vertical lines. A small inline plugin draws them after the bars, at the pixel the x scale gives for each value. Because the bin axis is linear, `scales.x.getPixelForValue(value)` is exactly where that value lies among the bins.

<Example name="mean-median" />

<<< @/examples/mean-median.ts

[chartjs-plugin-annotation](https://www.chartjs.org/chartjs-plugin-annotation/) works too: a line annotation with `scaleID: 'x'` and `value: mean` lands at the same place.
