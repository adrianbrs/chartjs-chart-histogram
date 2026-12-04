// A range dragged across bins: snapped to their edges and shaded behind the bars.
import {HistogramSelection} from '../../../src/index.ts';

const color = (context) => (context.selected ? 'rgb(75, 192, 192)' : 'rgb(201, 203, 207)');

function fire(chart, type, value) {
  const rect = chart.canvas.getBoundingClientRect();
  chart.canvas.dispatchEvent(
    new chart.canvas.ownerDocument.defaultView.MouseEvent(type, {
      bubbles: true,
      button: 0,
      clientX: rect.left + chart.scales.x.getPixelForValue(value),
      clientY: rect.top + chart.chartArea.bottom - 5
    })
  );
}

export default {
  config: {
    type: 'histogram',
    data: {
      datasets: [
        {
          data: [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 7],
          bins: [1, 2, 3, 4, 5, 6, 7, 8],
          backgroundColor: color
        }
      ]
    },
    plugins: [HistogramSelection],
    options: {
      events: [],
      plugins: {
        legend: false,
        tooltip: false,
        histogramSelection: {mode: 'range', backgroundColor: 'rgba(255, 206, 86, 0.4)'}
      },
      scales: {x: {display: false}, y: {display: false}}
    }
  },
  options: {
    canvas: {width: 512, height: 256},
    run(chart) {
      fire(chart, 'mousedown', 2.4);
      fire(chart, 'mousemove', 4.6);
      fire(chart, 'mouseup', 4.6);
    }
  }
};
