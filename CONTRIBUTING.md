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

## Commits and pull requests

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
- A pull request needs one `type:` label (`type: bug`, `type: enhancement`, `type: types`, `type: documentation`, `type: chore`); the release notes and the next version number are built from these labels.

## Releases

Publishing a GitHub release runs `.github/workflows/release.yml`, which publishes the tag's version to npm. A tag with a hyphen, such as `v1.0.0-rc.1`, is published under the `next` dist-tag.
