import {LineController} from 'chart.js';
import type {Chart, Scale} from 'chart.js';
import {computeDensity} from '../core/density.js';
import type {BinResult, Stat} from '../core/types.js';
import {datasetBins} from './binning.js';
import type {ResolvedOptions} from './binning.js';
import {resolveDatasetOptions} from './internals.js';
import {resolveSource} from './source.js';
import type {HistogramDensityControllerOptions} from './types.js';
import {datasetInput} from './values.js';
import {warnOnce} from './warn.js';
import type {ChartWarningCode} from './warn.js';

type Axis = 'x' | 'y';

/** A point of the curve, keyed by axis. */
type CurvePoint = Partial<Record<Axis, number>>;

/** The parts of the dataset meta this controller reads. */
interface DensityMeta {
  iScale?: Scale;
}

/** The scaled curve, or `null` when nothing is drawn. */
interface Curve {
  x: number[];
  y: number[];
}

/**
 * The `histogramDensity` dataset type: a density curve over a histogram.
 *
 * It extends the line controller. Its `source` names a histogram dataset; on every update
 * it reads that dataset's values and weights, estimates their density with
 * `computeDensity` over the histogram's bin range, and scales the curve to the
 * histogram's `stat`, so that it follows the bars. Its own `data` is ignored.
 */
export class HistogramDensityController extends LineController {
  static override id = 'histogramDensity';

  static override defaults = {
    datasetElementType: 'line',
    dataElementType: 'point',
    showLine: true,
    spanGaps: false,
    curve: 'kde',
    kernel: 'gaussian',
    bandwidth: 'scott',
    points: 512,
    borderWidth: 2,
    // A straight line between points takes Chart.js's fast path, which draws the points
    // that share a pixel column as a short vertical stroke: on a curve of 512 points,
    // notches at high pixel ratios. A monotone curve takes the full path, without
    // overshooting the points, so it stays at or above zero.
    cubicInterpolationMode: 'monotone',
    pointRadius: 0,
    pointHoverRadius: 0,
    pointHitRadius: 0
  };

  // In a chart of type 'histogramDensity', the axes of a histogram: both linear.
  static overrides = {
    scales: {
      _index_: {type: 'linear'},
      _value_: {type: 'linear', beginAtZero: true}
    }
  };

  // Members of the base classes that the published chart.js types leave out.
  declare _data: CurvePoint[];
  declare _parsing: unknown;
  declare options: Partial<HistogramDensityControllerOptions>;

  override configure(): void {
    super.configure();
    // The points built in `_dataCheck` are already parsed.
    this._parsing = false;
  }

  override buildOrUpdateElements(resetNewElements?: boolean): void {
    // As in the histogram controller: options of a replaced `chart.options` object.
    this.configure();
    super.buildOrUpdateElements(resetNewElements);
  }

  /** Replaces the base data check: hands Chart.js the points of the curve. */
  _dataCheck(): void {
    const dataset = this.getDataset() as {data?: unknown};
    if (!Array.isArray(dataset.data)) {
      dataset.data = [];
    }
    const meta = this._cachedMeta as unknown as DensityMeta;
    const iAxis = (meta.iScale?.axis ?? 'x') as Axis;
    const vAxis: Axis = iAxis === 'x' ? 'y' : 'x';
    const curve = this.curve();
    this._data = curve
      ? curve.x.map((position, i) => {
          const point: CurvePoint = {};
          point[iAxis] = position;
          point[vAxis] = curve.y[i];
          return point;
        })
      : [];
  }

  /** The curve over the source histogram, scaled to its statistic, or `null`. */
  private curve(): Curve | null {
    const {chart, index, options} = this;
    const warn = (code: ChartWarningCode, message: string) => {
      warnOnce(chart, index, code, message);
    };
    const source = histogramSource(chart, index, options.source);
    if (!source) {
      warn(
        'source-missing',
        `source ${JSON.stringify(options.source)} names no histogram dataset; the density curve is empty.`
      );
      return null;
    }
    const input = datasetInput(chart, source.index, source.options);
    if (input.kind === 'records') {
      warn(
        'density-degenerate',
        `the histogram of dataset ${String(source.index)} is pre-binned and has no values; there is no density curve.`
      );
      return null;
    }
    const bins = datasetBins(chart, source.index, source.options);
    // An empty histogram, or one whose own source is missing (it warns itself).
    if (input.kind === 'missing-source' || bins.edges.length < 2) {
      return null;
    }
    const factor = scaleFactor(bins, source.options);
    if (factor === null) {
      warn(
        'density-scale',
        `the histogram of dataset ${String(source.index)} is cumulative, or has bins of different widths with a stat other than 'density'; no single factor scales a density curve to its bars, so none is drawn.`
      );
      return null;
    }
    const {edges} = bins;
    const result = computeDensity(input.values as ArrayLike<number>, {
      curve: options.curve,
      kernel: options.kernel,
      bandwidth: options.bandwidth,
      points: options.points,
      weights: input.weights,
      domain: [edges[0], edges[edges.length - 1]],
      onWarn: warn
    });
    return {x: result.x, y: result.y.map((value) => value * factor)};
  }
}

/**
 * The histogram dataset named by `source`, with its options resolved fresh: Chart.js may
 * update it after this dataset.
 */
function histogramSource(
  chart: Chart,
  self: number,
  source: unknown
): {index: number; options: ResolvedOptions} | null {
  const resolved = resolveSource(chart, self, source);
  if (!resolved) {
    return null;
  }
  const chartType = (chart.config as {type?: string}).type;
  const type = chart.data.datasets[resolved.index].type ?? chartType;
  if (type !== 'histogram') {
    return null;
  }
  return {
    index: resolved.index,
    options: resolveDatasetOptions(chart, resolved.index, type)
  };
}

/**
 * The factor that turns a density (which integrates to 1) into the histogram's values:
 * 1 for `density`, `w` for `relative`, `100·w` for `percent` and `N·w` for `count`, where
 * `w` is the common bin width and `N` the total count (or weight) in the bins. `null` for
 * a cumulative histogram, and for bins of different widths unless the stat is `density`.
 */
function scaleFactor(bins: BinResult, options: ResolvedOptions): number | null {
  if (options.cumulative === 'forward' || options.cumulative === 'reverse') {
    return null;
  }
  const stat: Stat =
    options.stat === 'relative' || options.stat === 'percent' || options.stat === 'density'
      ? options.stat
      : 'count';
  if (stat === 'density') {
    return 1;
  }
  const width = bins.width;
  if (width === null) {
    return null;
  }
  if (stat === 'relative') {
    return width;
  }
  if (stat === 'percent') {
    return 100 * width;
  }
  return bins.counts.reduce((sum, count) => sum + count, 0) * width;
}
