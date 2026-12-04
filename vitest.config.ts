import {playwright} from '@vitest/browser-playwright';
import {createSaveFixtureImage} from 'chartjs-test-utils/node';
import {defineConfig} from 'vitest/config';

// `UPDATE_FIXTURES=1`: write the reference images that are missing or differ, rendered by
// Chromium. Without it a fixture never writes.
const updating = process.env.UPDATE_FIXTURES === '1';

// Keep the canvas on the CPU, which makes image comparison stable. Launch options belong
// to the provider (Vitest ignores them on an instance), and each browser takes its own,
// so every instance gets a provider.
const instances = [
  {
    browser: 'chromium',
    name: 'chromium',
    provider: playwright({launchOptions: {args: ['--disable-accelerated-2d-canvas']}})
  },
  {
    browser: 'firefox',
    name: 'firefox',
    provider: playwright({
      launchOptions: {
        firefoxUserPrefs: {'layers.acceleration.disabled': true, 'gfx.canvas.accelerated': false}
      }
    })
  },
  {browser: 'webkit', name: 'webkit', provider: playwright()}
] as const;

export default defineConfig({
  // What both projects share. One run of all of them (`pnpm test:coverage`) writes one
  // coverage report, merged over Node and the browsers.
  test: {
    // Istanbul, not v8: v8 coverage only works in Chromium.
    coverage: {
      provider: 'istanbul',
      include: ['src/**'],
      // Type declarations only, and the UMD entry, which the bundle smoke test covers.
      exclude: ['src/**/types.ts', 'src/index.umd.ts'],
      reporter: ['lcov', 'html', 'text-summary'],
      // The binning core is fully covered by the Node tests alone. The chart layer is
      // covered by the browser specs; a few defensive branches stay untested.
      thresholds: {
        'src/core/**': {statements: 100, branches: 100, functions: 100, lines: 100},
        'src/chart/**': {branches: 90}
      }
    },
    // Spies never leak from one test into the next.
    restoreMocks: true,
    // Random order, so that specs cannot depend on each other; the seed is printed and can
    // be replayed with --sequence.seed=<seed>.
    sequence: {shuffle: true},
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['test/unit/**/*.spec.ts']
        }
      },
      {
        extends: true,
        test: {
          name: 'browser',
          include: ['test/browser/**/*.spec.ts'],
          setupFiles: ['test/setup.browser.ts'],
          // One spec file at a time: animation and resize specs need a page that is not
          // throttled.
          fileParallelism: false,
          browser: {
            enabled: true,
            provider: playwright(),
            // A desktop-sized page: the default is a phone-sized frame.
            viewport: {width: 1024, height: 768},
            // Named, so that `--project chromium` selects one browser. Chromium alone
            // writes the reference images.
            instances: updating ? instances.slice(0, 1) : [...instances],
            commands: updating ? {saveFixtureImage: createSaveFixtureImage()} : {}
          }
        }
      }
    ]
  }
});
