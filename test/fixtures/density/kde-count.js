// A kernel density estimate over a count histogram of two clusters: the curve is scaled
// by the number of values times the bin width, so it follows the bars.
const spread = (i, a, b, c) => ((i * a) % 1) + ((i * b) % 1) + ((i * c) % 1);
const values = [
  ...Array.from({length: 120}, (_, i) => 2 + spread(i, 0.618, 0.414, 0.732)),
  ...Array.from({length: 80}, (_, i) => 6 + 0.6 * spread(i, 0.302, 0.577, 0.871))
];

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          type: 'histogramDensity',
          source: 1,
          data: [],
          borderColor: 'rgb(255, 99, 132)',
          borderWidth: 3
        },
        {
          data: values,
          binWidth: 0.5,
          backgroundColor: 'rgb(54, 162, 235)'
        }
      ]
    },
    options: {
      scales: {x: {display: false}, y: {display: false}}
    }
  },
  options: {
    canvas: {width: 512, height: 256}
  }
};
