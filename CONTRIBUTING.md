# Contributing

## Setup

You need Node.js 22.12 or later and [pnpm](https://pnpm.io) 12. The pnpm version is pinned in `package.json`; `corepack enable` makes your shell use it.

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
```

On Linux, WebKit needs system libraries that Playwright does not download. If it fails to start, run `pnpm exec playwright install-deps webkit` (it asks for `sudo`), or work with Chromium and Firefox and let CI run WebKit.

## Commands

| Command                 | What it does                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `pnpm dev`              | Watch mode: the unit specs in Node and the browser specs in Chromium                                   |
| `pnpm test:unit`        | The unit specs, in Node                                                                                |
| `pnpm test:browser`     | The browser specs in Chromium, Firefox and WebKit                                                      |
| `pnpm test:coverage`    | Every spec, with one merged coverage report in `coverage/`                                             |
| `pnpm test:types`       | Type tests: the published declarations, as a user's project sees them                                  |
| `pnpm test:integration` | The built package in Node (ESM, CommonJS, canvas), TypeScript 4.7 and latest, and a tree-shaking check |
| `pnpm test:umd`         | The UMD bundle with a script tag, after `pnpm build`                                                   |
| `pnpm check:package`    | publint, Are the Types Wrong and the tarball's file list, after `pnpm build`                           |
| `pnpm size`             | The gzipped size of each entry point against its limit, after `pnpm build`                             |
| `pnpm bench`            | Benchmarks of the binning core, in Node; writes `bench.json`                                           |
| `pnpm lint`             | ESLint and the Prettier check                                                                          |
| `pnpm format`           | Format every file with Prettier                                                                        |
| `pnpm typecheck`        | Type-check the sources, the tests and the config files                                                 |
| `pnpm build`            | Build `dist/`: ES modules, CommonJS, UMD and type declarations                                         |
| `pnpm test`             | Lint, type check, build and all specs                                                                  |
| `pnpm docs:dev`         | The documentation site, with live reload, at http://localhost:5173/chartjs-chart-histogram/            |
| `pnpm docs:build`       | Build the documentation site into `docs/.vitepress/dist`                                               |

The documentation lives in `docs/`: VitePress pages, and one file per chart in `docs/examples/`. A page shows an example with `<Example name="..." />` and its code with `<<< @/examples/....ts`, so the code a reader sees is the code that runs.

## Layout

- `src/core` is the binning. It is pure and must not import Chart.js or anything from `src/chart`; ESLint enforces this.
- `src/chart` is the Chart.js layer: the controller, the element and the types.
- `test/unit` runs in Node. `test/browser` runs in real browsers through Vitest browser mode and Playwright.

## Tests

- Import `describe`, `it` and `expect` from `vitest`; there are no globals.
- Browser specs create charts with `acquireChart` from `chartjs-test-utils`. Charts are destroyed after each test.
- Specs run in random order. A failing run prints its seed; replay it with `--sequence.seed=<seed>`.
- `src/core` must stay at 100% coverage on statements, branches, functions and lines; `pnpm test:coverage` fails below that.

### Unit specs of the core

| Folder                 | What it checks                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `test/unit/core`       | One spec per module, plus `degenerate.spec.ts` for the plan's edge-case tables                                      |
| `test/unit/properties` | Properties with `fast-check`: 100 runs locally, `FC_NUM_RUNS=1000` in CI                                            |
| `test/unit/parity`     | numpy and scipy goldens (`test/golden/numpy`, `test/golden/scipy`) and ten hand-computed cases (`test/golden/hand`) |
| `test/unit/regression` | One test per Highcharts, Plotly and d3 issue, with the data in `test/data/issues`                                   |

When fast-check finds a counterexample, copy it into a named unit test before fixing the code.

### numpy goldens

`test/golden/numpy/<dataset>.json` holds numpy's edges and counts for the datasets in `test/data/datasets.ts`, for the seven rules, fixed counts of 5 and 10, and each dataset's own cases. The parity spec rebuilds every dataset and checks its size and checksum first, so a changed generator fails with "dataset changed". Differences from numpy are listed, with their reason, in `ALLOWED` in `test/unit/parity/numpy.spec.ts`; any other difference fails.

### scipy goldens

`test/golden/scipy/<dataset>.json` holds `scipy.stats.gaussian_kde` curves for the same datasets: the Scott and Silverman rules, a fixed bandwidth and a domain, and the normal curve of `scipy.stats.norm.fit`, with 128 points each. For datasets of up to 10,000 values it also records the bandwidth computed from the exact sample variance, in rational numbers. `test/unit/parity/scipy.spec.ts` compares `computeDensity` with them; its `ALLOWED` and `IMPRECISE` lists hold the differences, with their reasons.

### Regenerating the goldens

Regenerate the goldens when a dataset changes (never in CI). It needs Python 3 and the numpy and scipy versions in `scripts/requirements.txt`:

```sh
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements.txt
node --experimental-strip-types scripts/datasets.ts .golden-data
.venv/bin/python scripts/golden-numpy.py .golden-data
.venv/bin/python scripts/golden-scipy.py .golden-data
```

## Code from other projects

Code under `src/` ends up in `dist/` and on npm, so it must be written here or come from a project whose license allows it, with credit. This applies to code written by hand, pasted from a site, or generated by a tool or an AI assistant.

- **Never** copy, translate or closely paraphrase code from proprietary or source-available projects, such as Highcharts. Reading their documentation, or running them to see how they behave, is fine.
- **Never** copy code under a copyleft license (GPL, LGPL, AGPL, MPL), code with no license, or snippets from Stack Overflow (CC BY-SA).
- Code from a permissive license (MIT, ISC, BSD, Apache-2.0) may be copied or ported. Credit it in a comment where it is used: the project, file, version and license. Then add its copyright and full license text to `THIRD-PARTY-NOTICES.md`. Apache-2.0 code also needs the project's `NOTICE` text and a note of what was changed.
- Code written from a formula, a paper or a description of an algorithm is not a copy. Name the method or source in a comment so a reader can check it.
- Config, CI and dev-only setup files (`.editorconfig`, workflows, test and build configs) need no credit, even when they started from Chart.js or another project. Nothing in them ships in the package.
- Test data copied from an issue tracker keeps the issue URL in its file under `test/data/issues`.

`THIRD-PARTY-NOTICES.md` ships in the npm package. The banner at the top of every `dist` file points to it.

## Commits and pull requests

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
- A pull request needs one `type:` label (`type: bug`, `type: enhancement`, `type: types`, `type: documentation`, `type: chore`); the release notes and the next version number are built from these labels.

## Releases

Publishing a GitHub release runs `.github/workflows/release.yml`, which publishes the tag's version to npm. A tag with a hyphen, such as `v1.0.0-rc.1`, is published under the `next` dist-tag.
