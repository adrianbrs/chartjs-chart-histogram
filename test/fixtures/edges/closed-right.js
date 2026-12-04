// closed: 'right': values on interior edges count in the bin on their left;
// the first bin also holds its lower edge.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5],
          backgroundColor: 'rgb(54, 162, 235)',
          bins: [0, 1, 2, 3, 4, 5],
          closed: 'right'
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
