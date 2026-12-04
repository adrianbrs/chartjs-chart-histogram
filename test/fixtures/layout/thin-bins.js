// 500 bins on a 512 px canvas: every bar is at least 1 px wide.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: Array.from({length: 2000}, (_, i) => (i % 50) + (i % 37) + (i % 13) / 13),
          backgroundColor: 'rgb(54, 162, 235)',
          bins: 500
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
