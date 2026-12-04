// SPIKE (M0) S9: one image fixture, written by Chromium and compared in every browser.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [0.5, 0.5, 0.5, 1.5, 3, 3.5, 4, 6, 7, 8, 9, 9.5],
          bins: [0, 1, 2, 5, 10],
          backgroundColor: 'rgba(54, 162, 235, 0.5)',
          borderColor: 'rgb(54, 162, 235)',
          borderWidth: 2
        }
      ]
    },
    options: {
      scales: {
        x: {display: false},
        y: {display: false}
      }
    }
  },
  options: {
    canvas: {
      height: 256,
      width: 512
    }
  }
};
