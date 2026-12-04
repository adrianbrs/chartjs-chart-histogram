// Bins with no values draw nothing; their neighbours keep their places.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [0.5, 0.5, 1.5, 6.5, 7.5, 7.5, 7.5, 9.5],
          backgroundColor: 'rgb(54, 162, 235)',
          bins: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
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
