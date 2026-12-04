// Equal values: one bin of width 1 centered on them.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [3, 3, 3, 3, 3],
          backgroundColor: 'rgb(54, 162, 235)'
        }
      ]
    },
    options: {
      scales: {
        x: {
          display: false
        },
        y: {
          display: false
        }
      }
    }
  },
  options: {
    canvas: {
      width: 512,
      height: 256
    }
  }
};
