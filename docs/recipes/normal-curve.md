# Normal curve

To compare data with a normal distribution, draw a line dataset over the histogram. Both share the linear x axis.

The curve and the bars must be on the same scale:

- With `stat: 'density'`, use the density itself: `pdf(x)`.
- With `stat: 'count'` and bins of width _w_, multiply by the number of values: `n × w × pdf(x)`.
- With `stat: 'percent'`, use `100 × w × pdf(x)`.

<Example name="mixed" />

<<< @/examples/mixed.ts
