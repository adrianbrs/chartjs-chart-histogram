import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {BinOptions} from '../../../src/core/index.js';
import {bin, expectEdges} from '../helpers.js';

interface HandRun {
  options: BinOptions;
  edges: number[];
  counts: number[];
  values?: number[];
  width?: number | null;
  dropped?: number;
  /** Compare every edge exactly, not only the outer ones. */
  exactEdges?: boolean;
}

interface HandCase {
  name: string;
  description: string;
  values: (number | null)[];
  runs: HandRun[];
}

const directory = join(import.meta.dirname, '../../golden/hand');
const cases = readdirSync(directory)
  .filter((file) => file.endsWith('.json'))
  .map((file) => JSON.parse(readFileSync(join(directory, file), 'utf8')) as HandCase);

// Ten tiny cases worked on paper: an anchor that does not depend on any library.
describe('hand-computed cases', () => {
  it('has ten cases', () => {
    expect(cases).toHaveLength(10);
  });

  describe.each(cases)('$name: $description', ({values, runs}) => {
    it.each(runs)('$options', (run) => {
      const result = bin(values, run.options);
      if (run.exactEdges) {
        expect(result.edges).toEqual(run.edges);
      } else {
        expectEdges(result.edges, run.edges, {exactEnds: true});
      }
      expect(result.counts).toEqual(run.counts);
      expect(result.values).toEqual(run.values ?? run.counts);
      if (run.width !== undefined) {
        expect(result.width).toBe(run.width);
      }
      expect(result.dropped).toBe(run.dropped ?? 0);
      expect(result.warnings).toEqual([]);
    });
  });
});
