// Tooltip on the first bin: its range, half open on the right.
import {triggerMouseEvent} from 'chartjs-test-utils';

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5],
          backgroundColor: 'rgb(54, 162, 235)',
          bins: [0, 1, 2, 3, 4, 5]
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
      },
      plugins: {
        legend: false,
        title: false,
        tooltip: {
          animation: false
        }
      }
    }
  },
  options: {
    canvas: {
      width: 512,
      height: 256
    },
    spriteText: true,
    run: async (chart) => {
      const bar = chart.getDatasetMeta(0).data[0];
      await triggerMouseEvent(chart, 'mousemove', {x: bar.x, y: chart.chartArea.bottom - 4});
    }
  }
};
