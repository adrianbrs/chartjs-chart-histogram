// Bins selected by click and shift-click, styled through the `selected` context flag.
import {afterEvent} from 'chartjs-test-utils';
import {HistogramSelection} from '../../../src/index.ts';

const color = (context) => (context.selected ? 'rgb(255, 99, 132)' : 'rgba(54, 162, 235, 0.5)');

async function click(chart, value, shiftKey) {
  const rect = chart.canvas.getBoundingClientRect();
  const handled = new Promise((resolve) => afterEvent(chart, 'click', resolve));
  chart.canvas.dispatchEvent(
    new chart.canvas.ownerDocument.defaultView.MouseEvent('click', {
      bubbles: true,
      clientX: rect.left + chart.scales.x.getPixelForValue(value),
      clientY: rect.top + chart.chartArea.top + 5,
      shiftKey
    })
  );
  await handled;
}

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 7],
          bins: [1, 2, 3, 4, 5, 6, 7, 8],
          backgroundColor: color,
          hoverBackgroundColor: color
        }
      ]
    },
    plugins: [HistogramSelection],
    options: {
      events: ['click'],
      plugins: {legend: false, tooltip: false},
      scales: {x: {display: false}, y: {display: false}}
    }
  },
  options: {
    canvas: {width: 512, height: 256},
    async run(chart) {
      await click(chart, 3.5, false);
      await click(chart, 5.5, true);
    }
  }
};
