// Three datasets in one bin group: the bars of all three line up on the same edges,
// stacked so the shared edges are easy to see.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {data: [1, 1, 2, 2, 2, 3, 4], binGroup: 'g', bins: 6, backgroundColor: 'rgb(54, 162, 235)'},
        {data: [3, 4, 4, 5, 6], binGroup: 'g', backgroundColor: 'rgb(255, 159, 64)'},
        {data: [5, 6, 6, 7], binGroup: 'g', backgroundColor: 'rgb(75, 192, 192)'}
      ]
    },
    options: {
      scales: {x: {display: false, stacked: true}, y: {display: false, stacked: true}}
    }
  },
  options: {
    canvas: {width: 512, height: 256}
  }
};
