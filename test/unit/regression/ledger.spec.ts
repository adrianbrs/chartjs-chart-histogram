import {readdirSync, readFileSync} from 'node:fs';
import {join, relative} from 'node:path';
import {describe, expect, it} from 'vitest';
import {ledger} from '../../data/issues/ledger.js';

const root = join(import.meta.dirname, '../..');

/** Every spec file of the unit and browser projects, as [path, text]. */
function specs(): [string, string][] {
  return ['unit', 'browser'].flatMap((dir) =>
    readdirSync(join(root, dir), {recursive: true, encoding: 'utf8'})
      .filter((path) => path.endsWith('.spec.ts'))
      .map((path): [string, string] => {
        const full = join(root, dir, path);
        return [relative(root, full), readFileSync(full, 'utf8')];
      })
  );
}

/** A test title that starts with an issue id: `it('hc-12077 ...'` or `it.each(...)('hc-...`. */
const TITLE = /\b(it|test)(\.todo|\.each\([\s\S]*?\))?\(\s*['"`]((?:hc|plotly|d3)-\d+)\b/gu;

interface Found {
  id: string;
  file: string;
  todo: boolean;
}

function titles(): Found[] {
  return specs().flatMap(([file, text]) =>
    Array.from(text.matchAll(TITLE), (match) => ({
      id: match[3],
      file,
      todo: match[2] === '.todo'
    }))
  );
}

describe('regression ledger', () => {
  const found = titles();
  const ids = new Set(ledger.map((row) => row.id));

  it('has one row per issue file, each once', () => {
    const files = readdirSync(join(root, 'data/issues'))
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -'.json'.length))
      .sort();
    expect([...ids].sort()).toEqual(files);
    expect(ids.size).toBe(ledger.length);
  });

  it.each(ledger.filter((row) => row.status === 'covered').map((row) => [row.id]))(
    '%s has a test',
    (id) => {
      expect(found.some((test) => test.id === id && !test.todo)).toBe(true);
    }
  );

  it('every issue id in a test title is a ledger row', () => {
    const unknown = found.filter((test) => !ids.has(test.id));
    expect(unknown).toEqual([]);
  });

  it('a row with a later part has a todo for it', () => {
    for (const row of ledger.filter((entry) => entry.later !== undefined)) {
      expect(
        found.some((test) => test.id === row.id && test.todo),
        row.id
      ).toBe(true);
    }
  });
});
