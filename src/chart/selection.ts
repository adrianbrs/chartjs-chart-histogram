import type {Chart, ChartEvent, Color, Plugin, Scale} from 'chart.js';
import {getRelativePosition} from 'chart.js/helpers';
import type {BinResult} from '../core/types.js';
import {getBins} from './getBins.js';
import {binIndexOf, histogramMetas} from './meta.js';
import type {HistogramMetaView} from './meta.js';
import {selectedBins, setSelectedBins} from './selected.js';
import type {BinSelection, HistogramSelectionOptions} from './types.js';

/** A drag shorter than this, in pixels, is a click. */
const CLICK_DISTANCE = 3;

/** A range drag in progress, in pixels along the index axis. */
interface Drag {
  datasetIndex: number;
  from: number;
  to: number;
}

/** What the plugin keeps per chart. */
interface PluginState {
  options: HistogramSelectionOptions;
  drag: Drag | null;
  /** Removes the DOM listeners the plugin added. */
  detach: () => void;
}

const states = new WeakMap<object, PluginState>();

/** The dataset meta of a visible histogram dataset, if `datasetIndex` is one. */
function histogramMeta(chart: Chart, datasetIndex: number): HistogramMetaView | undefined {
  return histogramMetas(chart).find((meta) => meta.index === datasetIndex);
}

/** The pixel along the index axis of a point. */
function along(scale: Scale, point: {x: number; y: number}): number {
  return scale.isHorizontal() ? point.x : point.y;
}

function insideArea(chart: Chart, point: {x: number; y: number}): boolean {
  const area = chart.chartArea;
  return (
    point.x >= area.left && point.x <= area.right && point.y >= area.top && point.y <= area.bottom
  );
}

/** The public view of a selection: its edges, bin indices and summed count. */
function describeSelection(
  datasetIndex: number,
  bins: readonly number[],
  result: BinResult
): BinSelection {
  let total = 0;
  for (const index of bins) {
    total += result.counts[index];
  }
  return {
    datasetIndex,
    start: result.edges[bins[0]],
    end: result.edges[bins[bins.length - 1] + 1],
    bins: [...bins],
    total
  };
}

/**
 * Selects `bins` of a dataset, or clears the selection when `bins` is empty, then calls
 * `onSelect` and redraws. Nothing happens when the selection does not change.
 */
function select(chart: Chart, meta: HistogramMetaView | null, bins: number[]): void {
  const state = states.get(chart);
  const previous = selectedBins(chart);
  const sorted = [...new Set(bins)].sort((a, b) => a - b);
  if (!meta || sorted.length === 0) {
    if (!previous) {
      return;
    }
    setSelectedBins(chart, undefined);
    state?.options.onSelect?.(null, chart);
  } else {
    if (
      previous?.datasetIndex === meta.index &&
      previous.bins.length === sorted.length &&
      previous.bins.every((bin, i) => bin === sorted[i])
    ) {
      return;
    }
    setSelectedBins(chart, {
      datasetIndex: meta.index,
      bins: sorted,
      edges: meta.bins.edges.slice(),
      stale: false
    });
    state?.options.onSelect?.(describeSelection(meta.index, sorted, meta.bins), chart);
  }
  chart.update();
}

/**
 * The non-empty bin under a point: in the first visible histogram dataset, in drawing
 * order, that has one there, as the `bin` interaction mode finds it.
 */
function binAt(
  chart: Chart,
  point: {x: number; y: number}
): {meta: HistogramMetaView; index: number} | null {
  if (!insideArea(chart, point)) {
    return null;
  }
  for (const meta of histogramMetas(chart)) {
    const value = meta.iScale.getValueForPixel(along(meta.iScale, point));
    const index = value === undefined ? -1 : binIndexOf(meta.bins.edges, value);
    if (index >= 0 && meta.bins.values[index] !== 0) {
      return {meta, index};
    }
  }
  return null;
}

/** 'bin' mode: a click selects a bin, shift-click adds or removes one. */
function click(chart: Chart, event: ChartEvent): void {
  const point = {x: event.x ?? NaN, y: event.y ?? NaN};
  const hit = binAt(chart, point);
  if (!hit) {
    select(chart, null, []);
    return;
  }
  const previous = selectedBins(chart);
  const shift = (event.native as MouseEvent | null)?.shiftKey === true;
  if (shift && previous && !previous.stale && previous.datasetIndex === hit.meta.index) {
    const bins = previous.bins.includes(hit.index)
      ? previous.bins.filter((bin) => bin !== hit.index)
      : [...previous.bins, hit.index];
    select(chart, hit.meta, bins);
    return;
  }
  select(chart, hit.meta, [hit.index]);
}

/**
 * The bins a range of pixels along the index axis covers, by any length: those whose
 * span overlaps the range. The bin edges then snap the range outward.
 */
function binsCovered(meta: HistogramMetaView, from: number, to: number): number[] {
  const scale = meta.iScale;
  const a = scale.getValueForPixel(from) ?? NaN;
  const b = scale.getValueForPixel(to) ?? NaN;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const {edges} = meta.bins;
  const bins: number[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    if (edges[i + 1] > lo && edges[i] < hi) {
      bins.push(i);
    }
  }
  return bins;
}

/** The pixels of a band from edge `start` to edge `end`, shaded behind the bars. */
function drawBand(chart: Chart, scale: Scale, start: number, end: number, color: Color): void {
  const {ctx, chartArea: area} = chart;
  const a = scale.getPixelForValue(start);
  const b = scale.getPixelForValue(end);
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.left, area.top, area.width, area.height);
  ctx.clip();
  ctx.fillStyle = color;
  if (scale.isHorizontal()) {
    ctx.fillRect(Math.min(a, b), area.top, Math.abs(b - a), area.height);
  } else {
    ctx.fillRect(area.left, Math.min(a, b), area.width, Math.abs(b - a));
  }
  ctx.restore();
}

function modifierPressed(options: HistogramSelectionOptions, event: MouseEvent): boolean {
  const key = options.modifierKey;
  return !key || event[`${key}Key`];
}

/**
 * Listens for range drags. The press is caught before other listeners on the canvas, such
 * as chartjs-plugin-zoom's drag-to-zoom: when it starts a selection, no other listener
 * sees it. With `modifierKey`, presses without the key are left to them.
 */
function attach(chart: Chart): () => void {
  const canvas = chart.canvas;
  const document = canvas.ownerDocument;
  // From the client coordinates alone: Chart.js prefers the event's offsets, but those of
  // a move over another element are from that element's corner, not the canvas's.
  const position = (event: MouseEvent) =>
    getRelativePosition({clientX: event.clientX, clientY: event.clientY} as MouseEvent, chart);

  const move = (event: MouseEvent) => {
    const state = states.get(chart);
    const meta = state?.drag ? histogramMeta(chart, state.drag.datasetIndex) : undefined;
    if (!state?.drag || !meta) {
      return;
    }
    const area = chart.chartArea;
    const scale = meta.iScale;
    const [min, max] = scale.isHorizontal() ? [area.left, area.right] : [area.top, area.bottom];
    state.drag.to = Math.min(Math.max(along(scale, position(event)), min), max);
    chart.draw();
  };

  const up = (event: MouseEvent) => {
    move(event);
    document.removeEventListener('mousemove', move);
    document.removeEventListener('mouseup', up);
    const state = states.get(chart);
    const drag = state?.drag;
    if (!state || !drag) {
      return;
    }
    state.drag = null;
    const meta = histogramMeta(chart, drag.datasetIndex) ?? null;
    if (!meta || Math.abs(drag.to - drag.from) < CLICK_DISTANCE) {
      select(chart, null, []);
      chart.draw();
      return;
    }
    select(chart, meta, binsCovered(meta, drag.from, drag.to));
    chart.draw();
  };

  const down = (event: MouseEvent) => {
    const state = states.get(chart);
    if (state?.options.mode !== 'range' || event.button !== 0) {
      return;
    }
    if (!modifierPressed(state.options, event)) {
      return;
    }
    const point = position(event);
    const meta = histogramMetas(chart)[0] as HistogramMetaView | undefined;
    if (!meta || !insideArea(chart, point)) {
      return;
    }
    event.stopImmediatePropagation();
    const pixel = along(meta.iScale, point);
    state.drag = {datasetIndex: meta.index, from: pixel, to: pixel};
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
  };

  canvas.addEventListener('mousedown', down, {capture: true});
  return () => {
    canvas.removeEventListener('mousedown', down, {capture: true});
    document.removeEventListener('mousemove', move);
    document.removeEventListener('mouseup', up);
  };
}

/**
 * The `histogramSelection` plugin: select bins of a histogram with the pointer.
 *
 * It is opt-in: register it, or list it in a chart's `plugins`. Its options sit under
 * `options.plugins.histogramSelection`:
 *
 * - `mode: 'bin'` (default): a click selects the bin under the pointer, at any height;
 *   shift-click adds or removes a bin; a click outside every bin clears the selection.
 * - `mode: 'range'`: a drag along the index axis selects the bins it covers, snapped to
 *   their edges, and shades the band behind the bars; a click clears it. With
 *   `modifierKey`, only drags with that key held select, so plain drags stay free for
 *   another plugin, such as drag-to-zoom.
 * - `onSelect(selection, chart)` is called after each change, with `null` when the
 *   selection is cleared, including when an update changes the edges.
 *
 * The scriptable context of each bar has `selected`, so a selection can be styled with
 * `backgroundColor: (ctx) => (ctx.selected ? a : b)`.
 */
export const HistogramSelection: Plugin<'histogram', HistogramSelectionOptions> = {
  id: 'histogramSelection',

  defaults: {
    mode: 'bin',
    modifierKey: null,
    backgroundColor: 'rgba(128, 128, 128, 0.2)',
    onSelect: null
  },

  start(chart: Chart, _args: unknown, options: HistogramSelectionOptions) {
    states.set(chart, {options, drag: null, detach: attach(chart)});
  },

  stop(chart: Chart) {
    states.get(chart)?.detach();
    states.delete(chart);
    setSelectedBins(chart, undefined);
  },

  beforeUpdate(chart: Chart, _args: unknown, options: HistogramSelectionOptions) {
    const state = states.get(chart);
    if (state) {
      state.options = options;
    }
  },

  afterUpdate(chart: Chart) {
    // The edges changed, or the dataset is no longer a histogram: the selection is void.
    // Its bars are already drawn unselected: a stale selection selects nothing.
    const selection = selectedBins(chart);
    if (selection && (selection.stale || !getBins(chart, selection.datasetIndex))) {
      setSelectedBins(chart, undefined);
      states.get(chart)?.options.onSelect?.(null, chart);
    }
  },

  afterEvent(chart: Chart, args: {event: ChartEvent}) {
    const state = states.get(chart);
    if (state?.options.mode === 'bin' && args.event.type === 'click') {
      click(chart, args.event);
    }
  },

  beforeDatasetsDraw(chart: Chart, _args: unknown, options: HistogramSelectionOptions) {
    if (options.mode !== 'range') {
      return;
    }
    const drag = states.get(chart)?.drag;
    const selection = selectedBins(chart);
    const datasetIndex = drag?.datasetIndex ?? selection?.datasetIndex;
    const meta = datasetIndex === undefined ? undefined : histogramMeta(chart, datasetIndex);
    if (!meta) {
      return;
    }
    const bins = drag ? binsCovered(meta, drag.from, drag.to) : (selection?.bins ?? []);
    if (bins.length === 0) {
      return;
    }
    const {edges} = meta.bins;
    drawBand(
      chart,
      meta.iScale,
      edges[bins[0]],
      edges[bins[bins.length - 1] + 1],
      options.backgroundColor
    );
  }
};
