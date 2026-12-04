// Draws the README image, docs/public/showcase.png, in Chromium.
//
//   pnpm readme:image
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = fileURLToPath(new URL('../../docs/public/showcase.png', import.meta.url));

const dir = await mkdtemp(join(tmpdir(), 'readme-image-'));
await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    outDir: dir,
    lib: {
      entry: join(here, 'charts.ts'),
      formats: ['iife'],
      name: 'charts',
      fileName: () => 'charts.js'
    }
  }
});
const script = await readFile(join(dir, 'charts.js'), 'utf8');
await rm(dir, {recursive: true});

const browser = await chromium.launch();
const page = await browser.newPage({deviceScaleFactor: 2, viewport: {width: 1200, height: 800}});
await page.setContent(`<!doctype html>
<style>
  body {margin: 0; font-family: system-ui, sans-serif;}
  #figure {display: inline-flex; gap: 24px; padding: 20px 24px; background: #fff;
    border: 1px solid #e5e7eb; border-radius: 12px;}
</style>
<div id="figure">
  <canvas id="waiting" width="520" height="380"></canvas>
  <canvas id="releases" width="520" height="380"></canvas>
</div>`);
await page.addScriptTag({content: script});

const [from, to, y] = await page.evaluate(() => globalThis.drag);
const box = await page.locator('#waiting').boundingBox();
await page.mouse.move(box.x + from, box.y + y);
await page.mouse.down();
await page.mouse.move(box.x + to, box.y + y, {steps: 5});
await page.mouse.up();
await page.mouse.move(0, 0);

await page.locator('#figure').screenshot({path: out, omitBackground: true});
await browser.close();
console.log(`Wrote ${out}`);
