// Two overlaid histograms with translucent fills on a shared bin group. Where the bars of
// one dataset meet, no darker seam may show.
const a = Array.from({length: 400}, (_, i) => 4 + 2 * Math.sin(i * 12.9898) * Math.cos(i * 4.1414));
const b = Array.from({length: 400}, (_, i) => 6 + 2 * Math.sin(i * 7.233) * Math.cos(i * 3.71));

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {data: a, binGroup: 'g', bins: 20, backgroundColor: 'rgba(54, 162, 235, 0.5)'},
        {data: b, binGroup: 'g', backgroundColor: 'rgba(255, 99, 132, 0.5)'}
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
