import {BarController} from 'chart.js';
import type {Element, Scale, UpdateMode} from 'chart.js';
import {computeBins} from '../core/computeBins.js';
import type {BinResult} from '../core/types.js';
import type {HistogramElement} from './element.js';
import {groupMembers, rawValues} from './groups.js';
import {barController} from './internals.js';
import type {BarRuler, IndexPixels, ScriptableContextInternal, ValuePixels} from './internals.js';
import type {HistogramBin, HistogramOptions} from './types.js';

// SPIKE (M0), design A: extend the bar controller and replace what it does with the raw
// data. Chart.js makes one element per entry of `this._data`, so the controller puts
// one record per bin there, and turns parsing off so the records are used as they are.

type Axis = 'x' | 'y';

/** The dataset options this controller reads, as the Chart.js resolver returns them. */
type ResolvedOptions = Partial<HistogramOptions>;

/** The parts of the dataset meta this controller reads and writes. */
interface HistogramMeta {
  iScale?: Scale;
  vScale?: Scale;
  data: HistogramElement[];
  bins?: BinResult;
}

/** A record keyed by axis, before it is typed as a bin. */
type BinRecord = Omit<HistogramBin, 'x' | 'y'> & Partial<Record<Axis, number>>;

/**
 * The `histogram` chart type.
 */
export class HistogramController extends BarController {
  static override id = 'histogram';

  static override defaults = {
    dataElementType: 'histogram',
    bins: 'sqrt',
    gap: 0
  };

  // The index axis is linear and ends exactly on the outer edges.
  static overrides = {
    scales: {
      _index_: {type: 'linear', bounds: 'data', offset: false, grid: {offset: false}},
      _value_: {type: 'linear', beginAtZero: true}
    }
  };

  // `bins` may be a function or an array, and is neither scriptable nor one value per
  // bar. Without these, Chart.js would call a `bins` function with its own context, and
  // read `bins: [0, 10, 20]` as one value per dataset index.
  static descriptors = {
    _scriptable: (name: string) => name !== 'bins' && !name.startsWith('on'),
    _indexable: (name: string) => name !== 'bins' && name !== 'domain'
  };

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
    // `_updateDatasets`), so without this the bins would use the previous options.
    this.configure();
    super.buildOrUpdateElements(resetNewElements);
  }

  /**
   * Replaces the base data check: bins the raw values and hands Chart.js one record per
   * bin. No array listeners are attached to the raw data: it is binned again on every
   * update anyway.
   */
  _dataCheck(): void {
    const dataset = this.getDataset() as {data?: unknown};
    if (!Array.isArray(dataset.data)) {
      dataset.data = [];
    }
    const bins = this.computeOwnBins();
    const {iAxis, vAxis} = this.axes;
    this.meta.bins = bins;
    this._data = bins.counts.map((count, index) => {
      const x0 = bins.edges[index];
      const x1 = bins.edges[index + 1];
      const record: BinRecord = {x0, x1, count, index};
      record[iAxis] = (x0 + x1) / 2;
      record[vAxis] = bins.values[index];
      return record as HistogramBin;
    });
  }

  private computeOwnBins(): BinResult {
    const {chart, index, options} = this;
    const values = rawValues(chart, index);
    const group = options.binGroup;
    if (group === undefined) {
      return computeBins(values, {bins: options.bins});
    }
    // Every member computes the shared edges itself, from the pooled values and the
    // options of the first member. The result is the same for each, and does not depend
    // on the order in which Chart.js updates the datasets.
    const members = groupMembers(chart, group);
    const leader = members[0] ?? index;
    const leaderOptions =
      leader === index
        ? options
        : ((chart.getDatasetMeta(leader).controller as Partial<HistogramController> | null)
            ?.options ?? options);
    const pooled: (number | null | undefined)[] = [];
    for (const member of members) {
      const memberValues = rawValues(chart, member);
      for (let i = 0; i < memberValues.length; i++) {
        pooled.push(memberValues[i]);
      }
    }
    const shared = computeBins(pooled, {bins: leaderOptions.bins});
    return computeBins(values, {bins: shared.edges});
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

  /** The base ruler measures category widths; bins carry their own. */
  _getRuler(): BarRuler {
    const scale = this.meta.iScale as Scale;
    return {min: 0, pixels: [], start: 0, end: 0, stackCount: 1, scale, grouped: false, ratio: 1};
  }

  /** A bar spans its bin's two edges, less the gap. */
  _calculateBarIndexPixels(index: number): IndexPixels {
    const scale = this.meta.iScale as Scale;
    const bin = this._data[index];
    const p0 = scale.getPixelForValue(bin.x0);
    const p1 = scale.getPixelForValue(bin.x1);
    const span = Math.abs(p1 - p0);
    const gap = this.options.gap ?? 0;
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
      // Neighbouring bars share an edge, so the line between them is drawn once: the
      // shorter of the two skips its border on that side (on a tie, the later one). The
      // taller one keeps it, so it is also drawn where the taller bar stands alone.
      if (!empty && (this.options.gap ?? 0) === 0) {
        const value = this.valueAt(index);
        const skipped: Record<string, boolean> = {};
        if (index > 0 && !this.isEmpty(index - 1) && value <= this.valueAt(index - 1)) {
          skipped[this.sideFacing(index, index - 1, properties.horizontal === true)] = true;
        }
        if (
          index < this._data.length - 1 &&
          !this.isEmpty(index + 1) &&
          value < this.valueAt(index + 1)
        ) {
          skipped[this.sideFacing(index, index + 1, properties.horizontal === true)] = true;
        }
        properties.borderSkipped = {
          ...(properties.borderSkipped as Record<string, boolean> | undefined),
          ...skipped
        };
      }
    }
    super.updateElement(element, index, properties, mode);
  }

  /** The side of bar `index` that faces bar `other`, in canvas terms. */
  private sideFacing(index: number, other: number, horizontal: boolean): string {
    const scale = this.meta.iScale as Scale;
    const bin = this._data[index];
    const neighbour = this._data[other];
    const center = scale.getPixelForValue((bin.x0 + bin.x1) / 2);
    const toward = scale.getPixelForValue((neighbour.x0 + neighbour.x1) / 2);
    if (horizontal) {
      return toward > center ? 'bottom' : 'top';
    }
    return toward < center ? 'left' : 'right';
  }

  override draw(): void {
    const ctx = this.chart.ctx;
    this.meta.data.forEach((element, index) => {
      if (!this.isEmpty(index) && !(element as {hidden?: boolean}).hidden) {
        element.draw(ctx);
      }
    });
  }

  // ---- labels and context -----------------------------------------------------------

  protected override getLabelAndValue(index: number): {label: string; value: string} {
    const bin = this._data[index];
    const last = index === this._data.length - 1;
    return {
      label: `[${String(bin.x0)}, ${String(bin.x1)}${last ? ']' : ')'}`,
      value: String(this.valueAt(index))
    };
  }

  /** Scriptable options see the bin as `raw`; the base would read the raw value at the bin's index. */
  getContext(index?: number, active?: boolean, mode?: UpdateMode): ScriptableContextInternal {
    const context = barController.getContext.call(this, index, active, mode);
    if (index !== undefined && index >= 0 && index < this.meta.data.length) {
      context.raw = this._data[index];
    }
    return context;
  }
}
