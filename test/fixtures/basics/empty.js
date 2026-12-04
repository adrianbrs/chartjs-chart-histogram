// No data: nothing is drawn.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [],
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
