// The hover colors on the third bar.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [
            0.3, 1.2, 1.9, 2.4, 2.8, 3.1, 3.3, 3.6, 3.9, 4.1, 4.2, 4.4, 4.5, 4.7, 4.8, 4.9, 4.95,
            5.0, 5.05, 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 5.8, 6.0, 6.1, 6.3, 6.5, 6.8, 7.0, 7.3, 7.6,
            7.9, 8.3, 8.8, 9.4, 10.1, 10.7
          ],
          backgroundColor: 'rgb(54, 162, 235)',
          bins: 8,
          hoverBackgroundColor: 'rgb(255, 99, 132)'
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
    },
    run: (chart) => {
      chart.setActiveElements([{datasetIndex: 0, index: 2}]);
      chart.draw();
    }
  }
};
