/// <reference types="vite/client" />
// Every image fixture under test/fixtures: a config (`.js`) and the reference image of
// the same base name. One describe per top-level fixture directory, so `-t spike` runs
// that directory's fixtures.
import {createFixtures} from 'chartjs-test-utils';
import {describe} from 'vitest';

const prefix = '../fixtures/';

const configs = import.meta.glob('../fixtures/**/*.js', {eager: true, import: 'default'});

const specsFromFixtures = createFixtures({
  configs,
  images: import.meta.glob('../fixtures/**/*.png', {eager: true, import: 'default', query: '?url'}),
  prefix
}) as (path: string) => () => void;

const directories = [
  ...new Set(Object.keys(configs).map((path) => path.slice(prefix.length).split('/')[0]))
].sort();

for (const directory of directories) {
  describe(directory, specsFromFixtures(directory));
}
