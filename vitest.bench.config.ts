import {defineConfig} from 'vitest/config';

// The benchmarks of the binning core, in Node: `pnpm bench`.
export default defineConfig({
  test: {
    environment: 'node',
    benchmark: {include: ['test/bench/**/*.bench.ts']},
    // Each case runs for about two seconds, after its data is built.
    testTimeout: 60_000
  }
});
