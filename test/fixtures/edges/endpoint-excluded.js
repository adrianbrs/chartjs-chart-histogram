// binWidth: 1 on values 6 to 9: the maximum is not an edge, so the last bin is
// [9, 10] and the axis ends at 10.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [6, 6.5, 7, 7, 7.5, 8, 9, 9, 9],
          backgroundColor: 'rgb(54, 162, 235)',
          binWidth: 1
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
