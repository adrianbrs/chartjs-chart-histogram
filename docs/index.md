---
layout: home

hero:
  name: chartjs-chart-histogram
  text: Histograms for Chart.js
  tagline: Give it raw values. It picks the bins, counts them, and draws each bar on its true bin edges on a numeric axis.
  actions:
    - theme: brand
      text: Get started
      link: /guide/
    - theme: alt
      text: Samples
      link: /samples/basic
    - theme: alt
      text: GitHub
      link: https://github.com/adrianbrs/chartjs-chart-histogram

features:
  - title: Bins you can trust
    details: The sqrt, Sturges, Rice, Scott, Freedman-Diaconis, Doane and auto rules match numpy, checked against numpy's own output on 27 datasets. Or set a count, a width, or the edges yourself.
  - title: Bars on the real edges
    details: The x axis is linear. Bins of different widths have bars of different widths, empty bins keep their place, and the pointer selects the bin under it.
  - title: Counts, shares and densities
    details: Show counts, relative frequencies, percentages or densities, forward or reverse cumulative, with optional weights.
  - title: Several datasets
    details: Overlay histograms, share bins across datasets, bin the values of another dataset, or draw bins counted elsewhere.
  - title: Density curves and selection
    details: Draw a kernel density estimate or a normal curve over the bars, and select bins by click or by dragging a range.
  - title: Headless binning
    details: computeBins and computeDensity work without Chart.js and without a DOM, from their own small entry point.
  - title: Typed and tested
    details: Written in TypeScript, with no runtime dependencies. Tested in Node, Chromium, Firefox and WebKit, with property-based tests of the binning.
---

<div class="vp-doc" style="max-width: 900px; margin: 48px auto 0; padding: 0 24px">

## A first chart

<Example name="basic" />

```js
import {Chart, registerables} from 'chart.js';
import {HistogramController, HistogramElement} from 'chartjs-chart-histogram';

Chart.register(...registerables, HistogramController, HistogramElement);

new Chart(canvas, {
  type: 'histogram',
  data: {
    datasets: [{label: 'Adults', data: heights}]
  }
});
```

</div>
