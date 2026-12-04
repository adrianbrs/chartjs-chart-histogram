import {Interaction} from 'chart.js';
import type {Chart, ChartEvent, Element, InteractionItem, InteractionModeFunction} from 'chart.js';
import {getRelativePosition} from 'chart.js/helpers';
import {binIndexOf, histogramMetas} from './meta.js';

/**
 * The `bin` interaction mode: in each visible histogram dataset, the bin under the pointer
 * along the index axis, at any height. Empty bins are never selected, and nothing is
 * selected while the pointer is outside the chart area.
 *
 * It is the default mode of the `histogram` chart type. In another chart type, set
 * `interaction: {mode: 'bin'}`.
 */
export const binMode: InteractionModeFunction = (chart: Chart, event: ChartEvent) => {
  const position = getRelativePosition(event, chart);
  const area = chart.chartArea;
  if (
    position.x < area.left ||
    position.x > area.right ||
    position.y < area.top ||
    position.y > area.bottom
  ) {
    return [];
  }
  const items: InteractionItem[] = [];
  for (const meta of histogramMetas(chart)) {
    const scale = meta.iScale;
    const value = scale.getValueForPixel(scale.isHorizontal() ? position.x : position.y);
    const index = value === undefined ? -1 : binIndexOf(meta.bins.edges, value);
    if (index < 0 || meta.bins.values[index] === 0) {
      continue;
    }
    const element = chart.getDatasetMeta(meta.index).data[index] as Element | undefined;
    if (element) {
      items.push({element, datasetIndex: meta.index, index});
    }
  }
  return items;
};

/** Adds the `bin` mode to Chart.js. Safe to call more than once. */
export function registerBinMode(): void {
  Interaction.modes.bin = binMode;
}
