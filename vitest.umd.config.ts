import {playwright} from '@vitest/browser-playwright';
import {defineConfig} from 'vitest/config';

// The UMD bundle, as a page loads it from a CDN: Chart.js and then the plugin with script
// tags, no module imports. Separate from vitest.config.ts, whose setup registers the ESM
// build. Run `pnpm build` first.
export default defineConfig({
  test: {
    include: ['test/umd/**/*.spec.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({launchOptions: {args: ['--disable-accelerated-2d-canvas']}}),
      instances: [{browser: 'chromium'}]
    }
  }
});
