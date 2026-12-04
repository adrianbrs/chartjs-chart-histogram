import {Chart} from 'chart.js';
import type {ChartConfiguration, ScriptableContext} from 'chart.js';
import {afterEvent} from 'chartjs-test-utils';
import zoomPlugin from 'chartjs-plugin-zoom';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {HistogramSelection} from '../../src/index.js';
import type {BinSelection, HistogramSelectionOptions} from '../../src/index.js';
import {asChart, at, bars, bins, histogram} from './helpers.js';
import type {Datasets} from './helpers.js';

// Counts 2, 1, 0, 3, 1 in the bins [0, 1), [1, 2), [2, 3), [3, 4), [4, 5].
const values = [0.5, 0.5, 1.5, 3.2, 3.5, 3.8, 4.5];
const edges = [0, 1, 2, 3, 4, 5];

const SELECTED = 'rgb(255, 0, 0)';
const OTHER = 'rgb(0, 0, 255)';
const color = (context: ScriptableContext<'histogram'>) => (context.selected ? SELECTED : OTHER);

type Point = {x: number; y: number};

/** No axes or grid lines, so that pixels show only the bars and the band. */
const noAxes = {scales: {x: {display: false}, y: {display: false}}};

/** A histogram chart with the selection plugin and an `onSelect` spy. */
function selectable(
  options: Partial<HistogramSelectionOptions> = {},
  // The clicked bar is also hovered: the hover colour follows the selection too.
  datasets: Datasets = [
    {data: values, bins: edges, backgroundColor: color, hoverBackgroundColor: color}
  ],
  extra: ChartConfiguration<'histogram'>['options'] = {}
) {
  const onSelect = vi.fn<(selection: BinSelection | null, chart: Chart) => void>();
  const chart = histogram(
    datasets,
    {...extra, plugins: {...extra.plugins, histogramSelection: {...options, onSelect}}},
    {width: 512, height: 256},
    [HistogramSelection]
  );
  return {chart, onSelect};
}

/** Clicks at a point, with or without shift, and waits until the chart has handled it. */
async function click(chart: Chart<'histogram'>, point: Point, shiftKey = false): Promise<void> {
  const rect = chart.canvas.getBoundingClientRect();
  const handled = new Promise<void>((resolve) => {
    afterEvent(asChart(chart), 'click', resolve);
  });
  chart.canvas.dispatchEvent(
    new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + point.x,
      clientY: rect.top + point.y,
      shiftKey,
      view: window
    })
  );
  await handled;
}

/** Presses at `from`, moves to `to` and releases there. */
function drag(chart: Chart<'histogram'>, from: Point, to: Point, init: MouseEventInit = {}): void {
  const rect = chart.canvas.getBoundingClientRect();
  const fire = (type: string, point: Point) => {
    chart.canvas.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        clientX: rect.left + point.x,
        clientY: rect.top + point.y,
        view: window,
        ...init
      })
    );
  };
  fire('mousedown', from);
  fire('mousemove', {x: (from.x + to.x) / 2, y: (from.y + to.y) / 2});
  fire('mousemove', to);
  fire('mouseup', to);
}

/** The fill colour of each bar. */
function colors(chart: Chart<'histogram'>): unknown[] {
  return bars(chart).map((bar) => bar.options.backgroundColor);
}

/** The colour of one canvas pixel, as [r, g, b, a]. */
function pixel(chart: Chart<'histogram'>, point: Point): number[] {
  return Array.from(chart.ctx.getImageData(point.x, point.y, 1, 1).data);
}

describe('HistogramSelection', () => {
  describe("mode 'bin'", () => {
    it('selects the bin under a click, at any height', async () => {
      const {chart, onSelect} = selectable();
      // Above the short bar of bin 1.
      await click(chart, at(chart, 1.5, 2.8));

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect.mock.calls[0][0]).toEqual({
        datasetIndex: 0,
        start: 1,
        end: 2,
        bins: [1],
        total: 1
      });
      expect(onSelect.mock.calls[0][1]).toBe(chart);
      expect(colors(chart)).toEqual([OTHER, SELECTED, OTHER, OTHER, OTHER]);
    });

    it('replaces the selection on a plain click and keeps it on the same bin', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 1.5, 0.5));
      await click(chart, at(chart, 3.5, 0.5));
      await click(chart, at(chart, 3.5, 0.5));

      expect(onSelect).toHaveBeenCalledTimes(2);
      expect(onSelect.mock.calls[1][0]?.bins).toEqual([3]);
      expect(colors(chart)).toEqual([OTHER, OTHER, OTHER, SELECTED, OTHER]);
    });

    it('adds and removes bins with shift-click', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 4.5, 0.5));
      await click(chart, at(chart, 0.5, 0.5), true);
      await click(chart, at(chart, 1.5, 0.5), true);

      expect(onSelect.mock.calls[2][0]).toEqual({
        datasetIndex: 0,
        start: 0,
        end: 5,
        bins: [0, 1, 4],
        total: 4
      });
      expect(colors(chart)).toEqual([SELECTED, SELECTED, OTHER, OTHER, SELECTED]);

      await click(chart, at(chart, 0.5, 0.5), true);
      await click(chart, at(chart, 1.5, 0.5), true);
      expect(onSelect.mock.calls[4][0]?.bins).toEqual([4]);
      await click(chart, at(chart, 4.5, 0.5), true);
      expect(onSelect.mock.calls[5][0]).toBeNull();
      expect(colors(chart)).toEqual([OTHER, OTHER, OTHER, OTHER, OTHER]);
    });

    it('starts a new selection with shift-click when there is none', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 3.5, 0.5), true);

      expect(onSelect.mock.calls[0][0]?.bins).toEqual([3]);
    });

    it('clears the selection on a click outside every bin', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 3.5, 0.5));
      // The empty bin [2, 3) has no bar.
      await click(chart, at(chart, 2.5, 0.5));
      expect(onSelect.mock.calls[1][0]).toBeNull();

      await click(chart, at(chart, 3.5, 0.5));
      // Outside the chart area.
      await click(chart, {x: 2, y: 2});
      expect(onSelect.mock.calls[3][0]).toBeNull();
      // Nothing to clear: no call.
      await click(chart, {x: 2, y: 2});
      expect(onSelect).toHaveBeenCalledTimes(4);
    });

    it('selects in the dataset drawn on top, and moves to another dataset', async () => {
      const {chart, onSelect} = selectable({}, [
        {data: [2.5], bins: edges},
        {data: values, bins: edges}
      ]);
      await click(chart, at(chart, 0.5, 0.5));
      expect(onSelect.mock.calls[0][0]).toMatchObject({datasetIndex: 1, bins: [0]});
      await click(chart, at(chart, 2.5, 0.5), true);
      expect(onSelect.mock.calls[1][0]).toMatchObject({datasetIndex: 0, bins: [2], total: 1});
    });

    it('ignores drags', () => {
      const {chart, onSelect} = selectable();
      drag(chart, at(chart, 0.5, 0.5), at(chart, 4.5, 0.5));

      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe("mode 'range'", () => {
    it('selects the bins a drag covers, snapped to their edges', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      drag(chart, at(chart, 1.6, 0.5), at(chart, 3.2, 0.5));

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect.mock.calls[0][0]).toEqual({
        datasetIndex: 0,
        start: 1,
        end: 4,
        bins: [1, 2, 3],
        total: 4
      });
      expect(colors(chart)).toEqual([OTHER, SELECTED, SELECTED, SELECTED, OTHER]);
    });

    it('selects a backward drag the same way', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      drag(chart, at(chart, 3.2, 0.5), at(chart, 1.6, 0.5));

      expect(onSelect.mock.calls[0][0]?.bins).toEqual([1, 2, 3]);
    });

    it('follows the pointer over other elements and past the chart area', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      const rect = chart.canvas.getBoundingClientRect();
      // An element away from the canvas: its events carry offsets from its own corner.
      const other = document.createElement('div');
      other.style.cssText = `position: fixed; left: ${String(rect.left + 40)}px; top: 0; width: 1px; height: 1px`;
      document.body.append(other);
      const fire = (target: EventTarget, type: string, point: Point) => {
        target.dispatchEvent(
          new MouseEvent(type, {
            bubbles: true,
            button: 0,
            clientX: rect.left + point.x,
            clientY: rect.top + point.y,
            view: window
          })
        );
      };

      try {
        fire(chart.canvas, 'mousedown', at(chart, 1.6, 0.5));
        fire(other, 'mousemove', at(chart, 3.2, 0.5));
        fire(other, 'mouseup', at(chart, 3.2, 0.5));
        fire(chart.canvas, 'mousedown', at(chart, 1.6, 0.5));
        fire(other, 'mouseup', {x: rect.width + 100, y: at(chart, 0, 0.5).y});
      } finally {
        other.remove();
      }

      expect(onSelect.mock.calls.map((call) => call[0]?.bins)).toEqual([
        [1, 2, 3],
        [1, 2, 3, 4]
      ]);
    });

    it('shades the band behind the bars, during the drag and after', () => {
      const {chart} = selectable(
        {mode: 'range', backgroundColor: 'rgb(0, 200, 0)'},
        undefined,
        noAxes
      );
      // Above every bar, inside the band.
      const inside = at(chart, 2.5, 2.9);
      const outside = at(chart, 4.5, 2.9);
      const rect = chart.canvas.getBoundingClientRect();
      const fire = (type: string, point: Point) => {
        chart.canvas.dispatchEvent(
          new MouseEvent(type, {
            bubbles: true,
            button: 0,
            clientX: rect.left + point.x,
            clientY: rect.top + point.y
          })
        );
      };
      fire('mousedown', at(chart, 1.6, 0.5));
      fire('mousemove', at(chart, 3.2, 0.5));
      expect(pixel(chart, inside)).toEqual([0, 200, 0, 255]);
      fire('mouseup', at(chart, 3.2, 0.5));

      expect(pixel(chart, inside)).toEqual([0, 200, 0, 255]);
      expect(pixel(chart, outside)[3]).toBe(0);
    });

    it('clears the selection on a click without a drag', () => {
      const {chart, onSelect} = selectable({mode: 'range'}, undefined, noAxes);
      drag(chart, at(chart, 0.5, 0.5), at(chart, 1.5, 0.5));
      drag(chart, at(chart, 3.5, 0.5), at(chart, 3.5, 0.5));

      expect(onSelect.mock.calls.map((call) => call[0]?.bins ?? null)).toEqual([[0, 1], null]);
      // The band is gone.
      expect(pixel(chart, at(chart, 0.5, 2.9))[3]).toBe(0);
    });

    it('ignores presses outside the chart area and with another button', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      drag(chart, {x: 2, y: 2}, at(chart, 3.5, 0.5));
      drag(chart, at(chart, 0.5, 0.5), at(chart, 3.5, 0.5), {button: 2});

      expect(onSelect).not.toHaveBeenCalled();
    });

    it('needs the modifier key when one is set', () => {
      const {chart, onSelect} = selectable({mode: 'range', modifierKey: 'shift'});
      drag(chart, at(chart, 0.5, 0.5), at(chart, 3.5, 0.5));
      expect(onSelect).not.toHaveBeenCalled();

      drag(chart, at(chart, 0.5, 0.5), at(chart, 3.5, 0.5), {shiftKey: true});
      expect(onSelect.mock.calls[0][0]?.bins).toEqual([0, 1, 2, 3]);
    });

    it('drags along the y axis of a horizontal histogram', () => {
      const {chart, onSelect} = selectable({mode: 'range'}, [{data: values, bins: edges}], {
        indexAxis: 'y'
      });
      drag(chart, at(chart, 0.5, 0.5, true), at(chart, 1.5, 0.5, true));

      expect(onSelect.mock.calls[0][0]?.bins).toEqual([0, 1]);
    });

    it('selects nothing over a part of the axis without bins', () => {
      const {chart, onSelect} = selectable({mode: 'range'}, undefined, {
        ...noAxes,
        scales: {x: {display: false, min: -5, max: 5}, y: {display: false}}
      });
      drag(chart, at(chart, -4, 0.5), at(chart, -2, 0.5));

      expect(onSelect).not.toHaveBeenCalled();
      expect(pixel(chart, at(chart, -3, 2.9))[3]).toBe(0);
    });

    it('drops a drag whose dataset is hidden before it ends', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      drag(chart, at(chart, 0.5, 0.5), at(chart, 1.5, 0.5));
      const rect = chart.canvas.getBoundingClientRect();
      const fire = (type: string, point: Point) => {
        chart.canvas.dispatchEvent(
          new MouseEvent(type, {
            bubbles: true,
            button: 0,
            clientX: rect.left + point.x,
            clientY: rect.top + point.y
          })
        );
      };
      const start = at(chart, 3.5, 0.5);
      const end = at(chart, 4.5, 0.5);
      fire('mousedown', start);
      chart.setDatasetVisibility(0, false);
      chart.update();
      fire('mousemove', end);
      fire('mouseup', end);

      // The first selection is cleared, and the second drag selects nothing.
      expect(onSelect.mock.calls.map((call) => call[0]?.bins ?? null)).toEqual([[0, 1], null]);
    });

    it('ignores clicks', async () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      await click(chart, at(chart, 0.5, 0.5));

      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe('updates', () => {
    it('keep the selection while the edges stay the same', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 3.5, 0.5));
      chart.update();
      chart.options.plugins = {...chart.options.plugins};
      chart.update();

      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(colors(chart)).toEqual([OTHER, OTHER, OTHER, SELECTED, OTHER]);
    });

    it('clear the selection when the edges change', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 3.5, 0.5));
      chart.data.datasets[0].bins = 10;
      chart.update();

      expect(onSelect.mock.calls[1][0]).toBeNull();
      expect(colors(chart).every((value) => value === OTHER)).toBe(true);
      expect(bins(chart).edges).toHaveLength(11);
    });

    it('clear the selection when its dataset is removed', async () => {
      const {chart, onSelect} = selectable();
      await click(chart, at(chart, 3.5, 0.5));
      chart.data.datasets.pop();
      chart.update();

      expect(onSelect.mock.calls[1][0]).toBeNull();
    });

    it('stop when the plugin is turned off, and leave no listener behind', () => {
      const {chart, onSelect} = selectable({mode: 'range'});
      const options = chart.options as {plugins: Record<string, unknown>};
      options.plugins.histogramSelection = false;
      chart.update();
      drag(chart, at(chart, 0.5, 0.5), at(chart, 3.5, 0.5));
      expect(onSelect).not.toHaveBeenCalled();

      const remove = vi.spyOn(chart.canvas, 'removeEventListener');
      chart.destroy();
      expect(remove.mock.calls.some((call) => call[0] === 'mousedown')).toBe(false);
    });

    it('remove the listeners when the chart is destroyed', () => {
      const {chart} = selectable({mode: 'range'});
      const remove = vi.spyOn(chart.canvas, 'removeEventListener');
      chart.destroy();

      expect(remove.mock.calls.some((call) => call[0] === 'mousedown')).toBe(true);
    });
  });

  it('sets selected only in the context of histogram bars', () => {
    const seen: unknown[] = [];
    histogram([
      {
        data: values,
        bins: edges,
        backgroundColor: (context: ScriptableContext<'histogram'>) => {
          seen.push(context.selected);
          return OTHER;
        }
      }
    ]);

    // Without the plugin, nothing is selected.
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((value) => value === false)).toBe(true);
  });

  describe('beside drag-to-zoom', () => {
    beforeAll(() => {
      Chart.register(zoomPlugin);
    });

    afterAll(() => {
      Chart.unregister(zoomPlugin);
    });

    it('leaves plain drags to the zoom plugin and takes drags with its key', () => {
      const {chart, onSelect} = selectable({mode: 'range', modifierKey: 'shift'}, undefined, {
        plugins: {zoom: {zoom: {drag: {enabled: true}, mode: 'x'}}}
      });
      const range = () => [chart.scales.x.min, chart.scales.x.max];
      const full = range();

      drag(chart, at(chart, 1.5, 0.5), at(chart, 3.5, 0.5), {shiftKey: true});
      expect(onSelect.mock.calls[0][0]?.bins).toEqual([1, 2, 3]);
      expect(range()).toEqual(full);

      drag(chart, at(chart, 1.5, 0.5), at(chart, 3.5, 0.5));
      expect(onSelect).toHaveBeenCalledTimes(1);
      const [min, max] = range();
      expect(min).toBeGreaterThan(full[0]);
      expect(max).toBeLessThan(full[1]);
    });
  });
});
