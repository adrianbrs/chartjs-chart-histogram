// The private Chart.js members this plugin relies on, typed in one place. They are not in
// the published chart.js types; they are read from `BarController`, `DatasetController`
// and the chart's `Config` at runtime. This file is the complete list of internal API the
// plugin touches, and `internalMembers` and `configMembers` are checked against Chart.js
// by a browser spec.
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

/** The names above, for the spec that checks they still exist in Chart.js. */
export const internalMembers: readonly (keyof BarControllerInternals)[] = [
  '_dataCheck',
  '_getRuler',
  '_calculateBarIndexPixels',
  '_calculateBarValuePixels',
  'getContext'
];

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
