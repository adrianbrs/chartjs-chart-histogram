// The headless entry.
import {computeBins} from 'chartjs-chart-histogram/core';
import type {BinResult, WarningCode} from 'chartjs-chart-histogram/core';

// The usual exact-equality check of two types.
/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters */
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/* eslint-enable @typescript-eslint/no-unnecessary-type-parameters */

export const result = computeBins([1, 2, 3, null], {
  bins: 'auto',
  weights: [1, 1, 2, 0],
  onWarn: (code: WarningCode, message: string) => {
    console.warn(code, message);
  }
});

export const exact: Equal<typeof result, BinResult> = true;
export const fromTyped = computeBins(Float64Array.from([1, 2]));

// @ts-expect-error values are numbers, not a string
computeBins('abc');
