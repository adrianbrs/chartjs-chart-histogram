// A histogram of the values of a hidden line dataset, named by id.
export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [],
          source: 'measurements',
          bins: 5,
          backgroundColor: 'rgb(153, 102, 255)'
        },
        {
          type: 'line',
          id: 'measurements',
          hidden: true,
          data: [2, 3, 3, 4, 4, 4, 5, 5, 6, 7, 7, 8].map((y, x) => ({x, y}))
        }
      ]
    },
    options: {
      scales: {x: {display: false}, y: {display: false}}
    }
  },
  options: {
    canvas: {width: 512, height: 256}
  }
};
