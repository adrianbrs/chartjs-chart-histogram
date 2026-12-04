// One value: one bin of width 1 centered on it.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [5],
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
