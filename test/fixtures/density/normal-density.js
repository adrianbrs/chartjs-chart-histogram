// The normal curve of the values over a density histogram, which it overlays directly.
const spread = (i) => ((i * 0.618) % 1) + ((i * 0.414) % 1) + ((i * 0.732) % 1) + ((i * 0.302) % 1);
const values = Array.from({length: 400}, (_, i) => 10 + 2 * spread(i));

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          type: 'histogramDensity',
          source: 1,
          curve: 'normal',
          data: [],
          borderColor: 'rgb(255, 159, 64)',
          borderWidth: 3
        },
        {
          data: values,
          bins: 12,
          stat: 'density',
          backgroundColor: 'rgba(75, 192, 192, 0.6)'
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
