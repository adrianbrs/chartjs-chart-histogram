# Contributing

## Setup

You need Node.js 22.12 or later and [pnpm](https://pnpm.io) 12. The pnpm version is pinned in `package.json`; `corepack enable` makes your shell use it.

```sh
pnpm install
pnpm exec playwright install chromium firefox webkit
```

On Linux, WebKit needs system libraries that Playwright does not download. If it fails to start, run `pnpm exec playwright install-deps webkit` (it asks for `sudo`), or work with Chromium and Firefox and let CI run WebKit.

## Commands

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `pnpm dev`           | Watch mode: the unit specs in Node and the browser specs in Chromium |
| `pnpm test:unit`     | The unit specs, in Node                                              |
| `pnpm test:browser`  | The browser specs in Chromium, Firefox and WebKit                    |
| `pnpm test:coverage` | Every spec, with one merged coverage report in `coverage/`           |
| `pnpm lint`          | ESLint and the Prettier check                                        |
| `pnpm format`        | Format every file with Prettier                                      |
| `pnpm typecheck`     | Type-check the sources, the tests and the config files               |
| `pnpm build`         | Build `dist/`: ES modules, CommonJS, UMD and type declarations       |
| `pnpm test`          | Everything CI runs: lint, type check, build, all specs               |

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

| Folder                 | What it checks                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------ |
| `test/unit/core`       | One spec per module, plus `degenerate.spec.ts` for the plan's edge-case tables       |
| `test/unit/properties` | Properties with `fast-check`: 100 runs locally, `FC_NUM_RUNS=1000` in CI             |
| `test/unit/parity`     | numpy goldens (`test/golden/numpy`) and ten hand-computed cases (`test/golden/hand`) |
| `test/unit/regression` | One test per Highcharts, Plotly and d3 issue, with the data in `test/data/issues`    |

When fast-check finds a counterexample, copy it into a named unit test before fixing the code.

### numpy goldens

`test/golden/numpy/<dataset>.json` holds numpy's edges and counts for the datasets in `test/data/datasets.ts`, for the seven rules, fixed counts of 5 and 10, and each dataset's own cases. The parity spec rebuilds every dataset and checks its size and checksum first, so a changed generator fails with "dataset changed". Differences from numpy are listed, with their reason, in `ALLOWED` in `test/unit/parity/numpy.spec.ts`; any other difference fails.

Regenerate the goldens when a dataset changes (never in CI). It needs Python 3 and the numpy version in `scripts/requirements.txt`:

```sh
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements.txt
node --experimental-strip-types scripts/datasets.ts .golden-data
.venv/bin/python scripts/golden-numpy.py .golden-data
```

## Commits and pull requests

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
- A pull request needs one `type:` label (`type: bug`, `type: enhancement`, `type: types`, `type: documentation`, `type: chore`); the release notes and the next version number are built from these labels.

## Releases

Publishing a GitHub release runs `.github/workflows/release.yml`, which publishes the tag's version to npm. A tag with a hyphen, such as `v1.0.0-rc.1`, is published under the `next` dist-tag.
