import {BarController} from 'chart.js';
import type {Element, Scale, UpdateMode} from 'chart.js';
import type {BinResult, Closed, Cumulative, Stat} from '../core/types.js';
import {datasetBins} from './binning.js';
import type {ResolvedOptions} from './binning.js';
import type {HistogramElement} from './element.js';
import {registerBinMode} from './interaction.js';
import {barController} from './internals.js';
import type {BarRuler, IndexPixels, ScriptableContextInternal, ValuePixels} from './internals.js';
import {formatRange, formatValue} from './label.js';
import {checkSelectedEdges, isSelected} from './selected.js';
import {roundTicks} from './ticks.js';
import {rangeLabel, rangeTitle} from './tooltip.js';
import type {HistogramBin} from './types.js';
import {warnOnce} from './warn.js';

type Axis = 'x' | 'y';

/** The parts of the dataset meta this controller reads and writes. */
interface HistogramMeta {
  iScale?: Scale;
  vScale?: Scale;
  data: HistogramElement[];
  bins?: BinResult;
  /** Set by Chart.js once the constructor has returned. */
  controller?: unknown;
}

/** A record keyed by axis, before it is typed as a bin. */
type BinRecord = Omit<HistogramBin, 'x' | 'y'> & Partial<Record<Axis, number>>;

/**
 * The `histogram` chart type.
 *
 * It extends the bar controller and replaces what that does with the raw data: the raw
 * values are binned on every update, and Chart.js gets one record per bin
 * (`HistogramBin`), with parsing turned off. Each bar spans its bin's two edges on a
 * linear index axis.
 */
export class HistogramController extends BarController {
  static override id = 'histogram';

  static override defaults = {
    dataElementType: 'histogram',
    bins: 'auto',
    closed: 'left',
    maxBins: 1000,
    stat: 'count',
    cumulative: false,
    gap: 0
  };

  // The index axis is linear and ends exactly on the outer edges, with ticks at round values
  // inside them (see `roundTicks` in `ticks.ts`). The pointer selects the bin under it
  // along the index axis (see `interaction.ts`). When the tooltip's items cover different
  // ranges, each line shows its own (see `tooltip.ts`).
  static overrides = {
    interaction: {mode: 'bin', intersect: false},
    plugins: {tooltip: {callbacks: {title: rangeTitle, label: rangeLabel}}},
    scales: {
      _index_: {
        type: 'linear',
        bounds: 'data',
        offset: false,
        grid: {offset: false},
        afterBuildTicks: roundTicks
      },
      _value_: {type: 'linear', beginAtZero: true}
    }
  };

  // `bins` may be a function or an array, `domain` and `weights` are arrays, and none is
  // a per-bar value. Without these, Chart.js would call a `bins` function with its own
  // context, and read `bins: [0, 10, 20]` as one value per dataset index.
  static descriptors = {
    _scriptable: (name: string) => name !== 'bins' && name !== 'onBinsComputed',
    _indexable: (name: string) => name !== 'bins' && name !== 'domain' && name !== 'weights'
  };

  /** Called by the Chart.js registry once the controller is registered. */
  static override afterRegister(): void {
    registerBinMode();
  }

  // Members of the base classes that the published chart.js types leave out.
  declare _data: HistogramBin[];
  declare _parsing: unknown;
  declare options: ResolvedOptions;

  private get meta(): HistogramMeta {
    return this._cachedMeta as unknown as HistogramMeta;
  }

  private get axes(): {iAxis: Axis; vAxis: Axis} {
    const iAxis = (this.meta.iScale?.axis ?? 'x') as Axis;
    return {iAxis, vAxis: iAxis === 'x' ? 'y' : 'x'};
  }

  /** The value plotted for a bin. */
  private valueAt(index: number): number {
    return this._data[index]?.[this.axes.vAxis] ?? 0;
  }

  /** An empty bin plots 0: it has no bar, is not drawn and is never hit. */
  private isEmpty(index: number): boolean {
    return this.valueAt(index) === 0;
  }

  // ---- options and data -------------------------------------------------------------

  override configure(): void {
    super.configure();
    // The records built in `_dataCheck` are already parsed.
    this._parsing = false;
  }

  override buildOrUpdateElements(resetNewElements?: boolean): void {
    // Chart.js resolves dataset options after building the elements (in
    // `_updateDatasets`). Without this, a replaced `chart.options` object would leave the
    // binning with the previous options.
    this.configure();
    super.buildOrUpdateElements(resetNewElements);
  }

  /**
   * Replaces the base data check: bins the input and hands Chart.js one record per bin.
   * No array listeners are attached to the raw data: it is binned again on every update
   * anyway.
   */
  _dataCheck(): void {
    const dataset = this.getDataset() as {data?: unknown};
    if (!Array.isArray(dataset.data)) {
      dataset.data = [];
    }
    const bins = this.computeOwnBins();
    const {iAxis, vAxis} = this.axes;
    this.meta.bins = bins;
    checkSelectedEdges(this.chart, this.index, bins.edges);
    this._data = bins.counts.map((count, index) => {
      const x0 = bins.edges[index];
      const x1 = bins.edges[index + 1];
      // Halves first: the sum of two edges near the largest double overflows.
      const record: BinRecord = {x0, x1, count, index};
      record[iAxis] = x0 / 2 + x1 / 2;
      record[vAxis] = bins.values[index];
      return record as HistogramBin;
    });
    // Chart.js bins once in the constructor and again in the update that follows. The
    // meta points to the controller only after the constructor, so the callback fires once
    // per update, the first one included.
    const {onBinsComputed} = this.options;
    if (typeof onBinsComputed === 'function' && this.meta.controller === this) {
      onBinsComputed({...bins, chart: this.chart, datasetIndex: this.index});
    }
  }

  /** The bins of this dataset, and a warning when their widths make counts mislead. */
  private computeOwnBins(): BinResult {
    const {chart, index, options} = this;
    const bins = datasetBins(chart, index, options);
    if (bins.width === null && bins.counts.length > 1 && (options.stat ?? 'count') === 'count') {
      warnOnce(
        chart,
        index,
        'unequal-widths',
        "bins of different widths with stat 'count': bar areas are not proportional to the counts; stat 'density' is usually meant"
      );
    }
    return bins;
  }

  // ---- scales -----------------------------------------------------------------------

  protected override getMinMax(scale: Scale, canStack?: boolean): {min: number; max: number} {
    const {iScale, bins} = this.meta;
    if (scale === iScale) {
      const edges = bins?.edges ?? [];
      return edges.length
        ? {min: edges[0], max: edges[edges.length - 1]}
        : {min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY};
    }
    return super.getMinMax(scale, canStack);
  }

  // ---- geometry ---------------------------------------------------------------------

  /**
   * The base ruler measures category widths, which bins do not have. Called once per
   * update, before the bars are placed; it also decides whether edges snap to device
   * pixels (see `edgePixel`).
   *
   * `ratio` only steers the inherited `inflateAmount: 'auto'`: with `ratio: 1` it is
   * 0.33 px, so thin neighbours overlap slightly instead of showing a hairline between
   * them; otherwise 0. Snapped bars meet on a whole pixel and need no overlap, which with
   * a translucent fill would show as a darker seam.
   */
  _getRuler(): BarRuler {
    const scale = this.meta.iScale as Scale;
    this.snapEdges = this.allBarsWide(scale);
    const ratio = this.snapEdges ? 0 : 1;
    return {min: 0, pixels: [], start: 0, end: 0, stackCount: 1, scale, grouped: false, ratio};
  }

  /** Whether edges snap to device pixels in this update. */
  private snapEdges = false;

  /** Whether every bin is at least 2 device pixels wide. */
  private allBarsWide(scale: Scale): boolean {
    const ratio = this.chart.currentDevicePixelRatio;
    const edges = this.meta.bins?.edges ?? [];
    for (let i = 1; i < edges.length; i++) {
      const width = Math.abs(
        scale.getPixelForValue(edges[i]) - scale.getPixelForValue(edges[i - 1])
      );
      if (!(width * ratio >= 2)) {
        return false;
      }
    }
    return edges.length > 1;
  }

  /**
   * The pixel of an edge. When every bar is at least 2 device pixels wide, edges snap to
   * the device pixel grid: neighbouring bars then meet on a whole pixel, with no
   * antialiased column that a translucent fill would show twice. Both bars at an edge
   * get the same value, so they still meet exactly.
   */
  private edgePixel(scale: Scale, value: number): number {
    const pixel = scale.getPixelForValue(value);
    if (!this.snapEdges) {
      return pixel;
    }
    const ratio = this.chart.currentDevicePixelRatio;
    return Math.round(pixel * ratio) / ratio;
  }

  /** A bar spans its bin's two edges, less the gap, and is never thinner than 1 px. */
  _calculateBarIndexPixels(index: number): IndexPixels {
    const scale = this.meta.iScale as Scale;
    const bin = this._data[index];
    const p0 = this.edgePixel(scale, bin.x0);
    const p1 = this.edgePixel(scale, bin.x1);
    const span = Math.abs(p1 - p0);
    const gap = Math.max(0, Number(this.options.gap) || 0);
    const size = Math.max(span - gap, Math.min(span, 1));
    const center = (p0 + p1) / 2;
    return {base: center - size / 2, head: center + size / 2, center, size};
  }

  /** An empty bin has no length, even with `minBarLength`. */
  _calculateBarValuePixels(index: number): ValuePixels {
    if (this.isEmpty(index)) {
      const base = (this.meta.vScale as Scale).getPixelForValue(0);
      return {base, head: base, size: 0};
    }
    return barController._calculateBarValuePixels.call(this, index);
  }

  protected override updateElement(
    element: Element,
    index: number | undefined,
    properties: Record<string, unknown>,
    mode: UpdateMode
  ): void {
    if (index !== undefined && index >= 0 && index < this._data.length) {
      const empty = this.isEmpty(index);
      properties.empty = empty;
      if (!empty && !(Number(this.options.gap) > 0)) {
        this.shareBorders(index, properties);
      }
    }
    super.updateElement(element, index, properties, mode);
  }

  /**
   * Neighbouring bars share an edge, so the line between them is drawn once: the shorter
   * of the two skips its border on that side (on a tie, the later one). The taller one
   * keeps it, so the line is also drawn where the taller bar stands alone.
   */
  private shareBorders(index: number, properties: Record<string, unknown>): void {
    const value = Math.abs(this.valueAt(index));
    const horizontal = properties.horizontal === true;
    const skipped: Record<string, boolean> = {};
    if (index > 0 && !this.isEmpty(index - 1) && value <= Math.abs(this.valueAt(index - 1))) {
      skipped[this.sideFacing(index, index - 1, horizontal)] = true;
    }
    const next = index + 1;
    if (next < this._data.length && !this.isEmpty(next) && value < Math.abs(this.valueAt(next))) {
      skipped[this.sideFacing(index, next, horizontal)] = true;
    }
    properties.borderSkipped = {
      ...(properties.borderSkipped as Record<string, boolean> | undefined),
      ...skipped
    };
  }

  /** The side of bar `index` that faces bar `other`, in canvas terms. */
  private sideFacing(index: number, other: number, horizontal: boolean): string {
    const scale = this.meta.iScale as Scale;
    const bin = this._data[index];
    const neighbour = this._data[other];
    const center = scale.getPixelForValue(bin.x0 / 2 + bin.x1 / 2);
    const toward = scale.getPixelForValue(neighbour.x0 / 2 + neighbour.x1 / 2);
    if (horizontal) {
      return toward > center ? 'bottom' : 'top';
    }
    return toward < center ? 'left' : 'right';
  }

  /** Draws every bar except the empty and the hidden ones. */
  override draw(): void {
    const ctx = this.chart.ctx;
    this.meta.data.forEach((element, index) => {
      if (!this.isEmpty(index) && !(element as {hidden?: boolean}).hidden) {
        element.draw(ctx);
      }
    });
  }

  // ---- labels and context -----------------------------------------------------------

  /** The tooltip title is the bin's range; the body line is its formatted value. */
  protected override getLabelAndValue(index: number): {label: string; value: string} {
    const bin = this._data[index];
    const {options} = this;
    const locale = this.chart.options.locale;
    const closed: Closed = options.closed === 'right' ? 'right' : 'left';
    const cumulative: Cumulative =
      options.cumulative === 'forward' || options.cumulative === 'reverse'
        ? options.cumulative
        : false;
    const stat: Stat =
      options.stat === 'relative' || options.stat === 'percent' || options.stat === 'density'
        ? options.stat
        : 'count';
    return {
      label: formatRange(bin.x0, bin.x1, {
        closed,
        cumulative,
        first: index === 0,
        last: index === this._data.length - 1,
        locale
      }),
      value: formatValue(this.valueAt(index), stat, locale)
    };
  }

  /**
   * Scriptable options see the bin as `raw` (the base would read the raw value at the
   * bin's index), and `selected`, set by the `histogramSelection` plugin.
   */
  getContext(index?: number, active?: boolean, mode?: UpdateMode): ScriptableContextInternal {
    const context = barController.getContext.call(this, index, active, mode);
    if (index !== undefined && index >= 0 && index < this.meta.data.length) {
      context.raw = this._data[index];
      context.selected = isSelected(this.chart, this.index, index);
    }
    return context;
  }
}
