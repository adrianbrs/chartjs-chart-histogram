// The private Chart.js members this plugin relies on, typed in one place. They are not in
// the published chart.js types; every one is read from `BarController` or
// `DatasetController` at runtime. This file is the complete list of internal API the
// plugin touches, and `internalMembers` is checked against Chart.js by a browser spec.
import {BarController} from 'chart.js';
import type {Scale, UpdateMode} from 'chart.js';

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
