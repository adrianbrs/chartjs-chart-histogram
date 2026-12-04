// The private Chart.js members this plugin relies on, typed in one place. They are not in
// the published chart.js types; they are read from `BarController`, `DatasetController`
// and the chart's `Config` at runtime. This file is the complete list of internal API the
// plugin touches, and test/browser/internals.spec.ts checks it against Chart.js.
import {BarController} from 'chart.js';
import type {Chart, Scale, UpdateMode} from 'chart.js';

/** `_getRuler()` of the bar controller. */
export interface BarRuler {
  min: number;
  pixels: number[];
  start: number;
  end: number;
  stackCount: number;
  scale: Scale;
  grouped: boolean;
  ratio: number;
}

/** Pixels of a bar along the index axis. */
export interface IndexPixels {
  base: number;
  head: number;
  center: number;
  size: number;
}

/** Pixels of a bar along the value axis. */
export interface ValuePixels {
  base: number;
  head: number;
  size: number;
}

/** The context Chart.js hands to scriptable options. */
export interface ScriptableContextInternal {
  raw?: unknown;
  [key: string]: unknown;
}

/** Private members of `BarController` (and of `DatasetController`, its base). */
export interface BarControllerInternals {
  _dataCheck(): void;
  _getRuler(): BarRuler;
  _calculateBarIndexPixels(index: number, ruler: BarRuler): IndexPixels;
  _calculateBarValuePixels(index: number): ValuePixels;
  getContext(index?: number, active?: boolean, mode?: UpdateMode): ScriptableContextInternal;
}

/** The bar controller's prototype, to call the private members as `super` would. */
export const barController = BarController.prototype as unknown as BarControllerInternals;

/**
 * The methods above and the number of parameters each declares, for the spec that checks
 * them against Chart.js.
 */
export const internalMembers: Readonly<Record<keyof BarControllerInternals, number>> = {
  _dataCheck: 0,
  _getRuler: 0,
  _calculateBarIndexPixels: 2,
  _calculateBarValuePixels: 1,
  getContext: 3
};

/**
 * Private fields of a dataset controller that the histogram controller reads or sets:
 * its meta, the array of its records, and whether Chart.js parses them.
 */
export const internalFields = ['_cachedMeta', '_data', '_parsing'] as const;

/** The members of `chart.config` that resolve a dataset's options, as `configure()` does. */
export interface ConfigInternals {
  datasetScopeKeys(type: string): unknown;
  getOptionScopes(mainScope: object, keyLists: unknown, resetCache?: boolean): unknown;
  createResolver(scopes: unknown, context: object): Record<string, unknown>;
}

/** The names above, for the spec that checks they still exist in Chart.js. */
export const configMembers: readonly (keyof ConfigInternals)[] = [
  'datasetScopeKeys',
  'getOptionScopes',
  'createResolver'
];

/**
 * The options of another dataset, resolved fresh, as its controller's `configure()` would.
 * A controller's own `options` may be from the previous update, or not exist yet: Chart.js
 * updates datasets in index order and bins the first one while creating its controller.
 * @param chart - the chart
 * @param index - the dataset's index in `chart.data.datasets`
 * @param type - the dataset's chart type
 */
export function resolveDatasetOptions(
  chart: Chart,
  index: number,
  type: string
): Record<string, unknown> {
  const config = chart.config as unknown as ConfigInternals;
  const dataset = chart.data.datasets[index];
  const scopes = config.getOptionScopes(dataset, config.datasetScopeKeys(type), true);
  // The dataset context that `DatasetController.getContext()` builds.
  const context = Object.assign(Object.create(chart.getContext()) as object, {
    active: false,
    dataset,
    datasetIndex: index,
    index,
    mode: 'default',
    type: 'dataset'
  });
  return config.createResolver(scopes, context);
}
