// The private Chart.js members listed in src/chart/internals.ts. When Chart.js renames or
// changes one, this is the first spec to fail, and its message names the member.
import {BarController, DatasetController} from 'chart.js';
import {describe, expect, it} from 'vitest';
import {configMembers, internalFields, internalMembers} from '../../src/chart/internals.js';
import {histogram, thousand} from './helpers.js';

describe('Chart.js internals', () => {
  it.each(Object.entries(internalMembers))(
    'BarController has %s, with %i parameters',
    (name, parameters) => {
      const member = (BarController.prototype as unknown as Record<string, unknown>)[name];
      expect(typeof member, name).toBe('function');
      expect((member as (...args: unknown[]) => unknown).length, name).toBe(parameters);
    }
  );

  it.each(internalFields.map((name) => [name]))('a controller has the field %s', (name) => {
    const chart = histogram([{data: thousand}]);
    const controller = chart.getDatasetMeta(0).controller;
    expect(controller).toBeInstanceOf(DatasetController);
    expect(name in controller, name).toBe(true);
    expect((controller as unknown as Record<string, unknown>)[name], name).not.toBeUndefined();
  });

  it.each(configMembers.map((name) => [name]))('the chart config has %s', (name) => {
    const config = histogram([{data: thousand}]).config as unknown as Record<string, unknown>;
    expect(typeof config[name], name).toBe('function');
  });
});
