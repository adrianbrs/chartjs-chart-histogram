// A density histogram with a line on the same linear axis: the line's points sit at
// their x values, not at bar centers.
const values = [1.2, 1.8, 2.1, 2.4, 2.6, 2.9, 3.1, 3.3, 3.4, 3.6, 3.9, 4.2, 4.8, 5.5];

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          type: 'line',
          data: [
            {x: 1, y: 0.05},
            {x: 2, y: 0.2},
            {x: 3, y: 0.35},
            {x: 4, y: 0.2},
            {x: 5, y: 0.08},
            {x: 6, y: 0.02}
          ],
          borderColor: 'rgb(255, 99, 132)',
          borderWidth: 3,
          pointRadius: 0
        },
        {
          data: values,
          bins: [1, 2, 3, 4, 5, 6],
          stat: 'density',
          backgroundColor: 'rgb(54, 162, 235)'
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
