// The two charts of the README image, bundled and drawn by `render.js`.
import {Chart, registerables, type ScriptableContext} from 'chart.js';
import {
  HistogramController,
  HistogramDensityController,
  HistogramElement,
  HistogramSelection
} from '../../src/index.js';
import {releaseNew, releaseOld, waitingTimes} from '../../docs/examples/data/index.js';

Chart.register(...registerables, HistogramController, HistogramElement, HistogramDensityController);
Chart.defaults.font.size = 13;
Chart.defaults.color = '#4b5563';
Chart.defaults.animation = false;
Chart.defaults.plugins.title.font = {size: 15, weight: 'bold'};
Chart.defaults.plugins.title.color = '#111827';
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.pointStyleWidth = 22;

const blue = 'rgb(54, 162, 235)';
const red = 'rgb(255, 99, 132)';
const orange = 'rgb(255, 159, 64)';
const teal = 'rgb(75, 192, 192)';

// Narrow bins where the values are dense, wide bins in the tails.
const low = Math.floor(Math.min(...waitingTimes));
const high = Math.ceil(Math.max(...waitingTimes));
const edges = [low, 45, 49, 52, 54, 56, 58, 61, 65, 70, 74, 77, 79, 81, 83, 86, 90, high];

const selectedColor = (context: ScriptableContext<'histogram'>) =>
  context.selected ? 'rgba(75, 192, 192, 0.75)' : 'rgba(54, 162, 235, 0.45)';
const selectedBorder = (context: ScriptableContext<'histogram'>) =>
  context.selected ? teal : blue;

const waiting = new Chart(document.getElementById('waiting') as HTMLCanvasElement, {
  type: 'histogram',
  data: {
    datasets: [
      {
        type: 'histogramDensity',
        pointStyle: 'line',
        pointRadius: 0,
        label: 'Kernel density',
        data: [],
        source: 'waiting',
        borderColor: red,
        borderWidth: 2.5
      },
      {
        type: 'histogramDensity',
        pointStyle: 'line',
        pointRadius: 0,
        label: 'Normal fit',
        data: [],
        source: 'waiting',
        curve: 'normal',
        borderColor: orange,
        borderWidth: 2,
        borderDash: [6, 4]
      },
      {
        id: 'waiting',
        label: 'Eruptions',
        data: waitingTimes,
        bins: edges,
        stat: 'density',
        backgroundColor: selectedColor,
        borderColor: selectedBorder,
        borderWidth: 1,
        pointStyle: 'rect'
      }
    ]
  },
  plugins: [HistogramSelection],
  options: {
    responsive: false,
    plugins: {
      title: {display: true, text: 'Bins of any width, with density curves'},
      subtitle: {display: true, text: 'Drag to select a range', padding: {bottom: 8}},
      histogramSelection: {
        mode: 'range',
        backgroundColor: 'rgba(75, 192, 192, 0.12)',
        onSelect(selection, chart) {
          const subtitle = chart.options.plugins?.subtitle;
          if (subtitle && selection) {
            subtitle.text = `Selected ${String(selection.start)} to ${String(selection.end)} min: ${String(selection.total)} eruptions`;
          }
        }
      }
    },
    scales: {
      x: {title: {display: true, text: 'Waiting time (min)'}},
      y: {title: {display: true, text: 'Density'}}
    }
  }
});

new Chart(document.getElementById('releases') as HTMLCanvasElement, {
  type: 'histogram',
  data: {
    datasets: [
      {
        type: 'histogramDensity',
        pointStyle: 'line',
        pointRadius: 0,
        label: 'v1 density',
        data: [],
        source: 'v1',
        borderColor: blue,
        borderWidth: 2.5
      },
      {
        type: 'histogramDensity',
        pointStyle: 'line',
        pointRadius: 0,
        label: 'v2 density',
        data: [],
        source: 'v2',
        borderColor: red,
        borderWidth: 2.5
      },
      {
        id: 'v1',
        label: 'v1',
        data: releaseOld,
        bins: 'fd',
        binGroup: 'releases',
        stat: 'percent',
        backgroundColor: 'rgba(54, 162, 235, 0.35)',
        borderColor: blue,
        borderWidth: 1,
        pointStyle: 'rect'
      },
      {
        id: 'v2',
        label: 'v2',
        data: releaseNew,
        bins: 'fd',
        binGroup: 'releases',
        stat: 'percent',
        backgroundColor: 'rgba(255, 99, 132, 0.35)',
        borderColor: red,
        borderWidth: 1,
        pointStyle: 'rect'
      }
    ]
  },
  options: {
    responsive: false,
    plugins: {
      title: {display: true, text: 'Overlaid datasets on shared bins'},
      subtitle: {
        display: true,
        text: "Freedman–Diaconis rule, numpy's edges",
        padding: {bottom: 8}
      },
      tooltip: {enabled: false}
    },
    scales: {
      x: {title: {display: true, text: 'Response time (ms)'}},
      y: {
        title: {display: true, text: 'Requests (%)'},
        ticks: {callback: (value) => `${String(value)}%`}
      }
    }
  }
});

// For the renderer: the pixels of a drag from 74 to 86 minutes, inside the chart area.
const x = waiting.scales.x;
(window as unknown as {drag: number[]}).drag = [
  x.getPixelForValue(74.5),
  x.getPixelForValue(85.5),
  (waiting.chartArea.top + waiting.chartArea.bottom) / 2
];
