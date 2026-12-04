# M0 findings

Milestone M0 of the [technical implementation plan](https://claude.ai/artifact/Sw7yH4HpMd5A1Zujwo8rKS), finished on 2026-12-04.

**Result: design A holds.** `HistogramController` extends `BarController`. Every spike test passes on Chart.js 4.0.1, 4.4.0 and 4.6.2 in Chromium and Firefox locally, and on 4.6.2 in Chromium, Firefox and WebKit on the CI runner. The spike code is on the branch `spike/m0`, which is kept for reference and not merged.

The spike changed seven details of the plan; they are listed under "Changes to the technical plan".

## Spike tests

Run with `test/browser/spike.spec.ts` and `test/browser/fixtures.spec.ts` on `spike/m0`. For 4.0.1 and 4.4.0 the version was swapped with `pnpm add -D chart.js@<version>`. Test S0 prints `Chart.version` from inside the browser, which confirmed the swapped version was the one loaded.

| Test     | What it checks                                                                                                                                                                                               | 4.0.1 | 4.4.0 | 4.6.2 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----- | ----- |
| S0       | Every private member in `src/chart/internals.ts` exists on `BarController.prototype`                                                                                                                         | pass  | pass  | pass  |
| S1       | 1,000 values, edges `[0, 1, 2, 5, 10]`: 4 bars, each within 0.5 px of its edges; scriptable options see the bin as `raw`                                                                                     | pass  | pass  | pass  |
| S2       | Same on a horizontal chart, and on a reversed index axis                                                                                                                                                     | pass  | pass  | pass  |
| S3       | Element count follows the bin count: replace, shrink, empty, push in place                                                                                                                                   | pass  | pass  | pass  |
| S4       | One `update()` re-bins after: `dataset.bins` changed, dataset object replaced, `chart.options` replaced; an edge array and a function in `bins` are not resolved as Chart.js scriptable or indexable options | pass  | pass  | pass  |
| S5       | Index scale `min` and `max` equal the outer edges                                                                                                                                                            | pass  | pass  | pass  |
| S6       | Pointer selects a bin anywhere along it, above a short bar, never an empty bin; tooltip titles `[0, 1)` and `[3, 4]`; a wide bin beside a narrow one; `index` mode with `intersect: true`                    | pass  | pass  | pass  |
| S6 limit | `index` mode with `intersect: false` picks the nearest bar center (documents a known limit, see below)                                                                                                       | pass  | pass  | pass  |
| S7       | Two and three datasets in a `binGroup` share edges across updates, with one hidden and one added later                                                                                                       | pass  | pass  | pass  |
| S8       | One border line between neighbours, kept by the taller bar; an empty bin draws nothing even with `minBarLength: 5`                                                                                           | pass  | pass  | pass  |
| S9       | Image fixture written by Chromium, compared in Chromium and Firefox locally                                                                                                                                  | pass  | pass  | pass  |
| S9       | Same fixture, compared in Chromium, Firefox and WebKit on the CI runner ([run 47250533178](https://github.com/adrianbrs/chartjs-chart-histogram/actions/runs/47250533178), 85 tests)                         |       |       | pass  |
| S10      | `tsc --noEmit` over the controller, the types and a `type: 'histogram'` config; no `any` outside `internals.ts`                                                                                              | pass  | pass  | pass  |

Each safeguard in the controller was checked by removing it and confirming a test fails: the option descriptors (8 tests fail), the `configure()` call before binning (S4, replaced `chart.options`), the `getContext` override (S1), the shared-border rule (S8), the empty-bin length override (S8), and `getMinMax` (S5, S6).

## Private Chart.js API used

Read from `src/chart/internals.ts`. All exist with the same behaviour in 4.0.1, 4.4.0 and 4.6.2.

| Member                         | Where               | Used for                                     |
| ------------------------------ | ------------------- | -------------------------------------------- |
| `_dataCheck()`                 | `DatasetController` | Replaced: puts one record per bin in `_data` |
| `_getRuler()`                  | `BarController`     | Replaced: skips the category-width scan      |
| `_calculateBarIndexPixels()`   | `BarController`     | Replaced: bar span from the two edges        |
| `_calculateBarValuePixels()`   | `BarController`     | Wrapped: zero length for an empty bin        |
| `getContext()`                 | `DatasetController` | Wrapped: `raw` is the bin record             |
| `_data`, `_parsing`, `options` | `DatasetController` | Fields read or set; declared on the subclass |

## Changes to the technical plan

1. **Chart.js 4.0.0 was never published to npm.** The `next` dist-tag still points at `4.0.0-release`, and 4.0.1 followed 35 minutes later on 2022-11-14. The compatibility floor is 4.0.1. The peer range `>=4.0.0 <5` can stay: npm resolves it to 4.0.1 and later, because prereleases do not match.
2. **The extra `configure()` call is needed, for one case only.** Chart.js option resolvers read a mutated dataset live, and a replaced dataset object gets a new controller. Only a replaced `chart.options` object leaves the controller with a stale resolver. The call stays; S4 now tests that case.
3. **`meta._sorted = false` is not needed, and was dropped.** For contiguous bins, Chart.js's narrowed pointer search always brackets the bin under the pointer, so it cannot miss one.
4. **New known limit: `intersect: false`.** Chart.js's `nearest` and `index` modes with `intersect: false` rank bars by distance to their center (`getNearestCartesianItems`). Next to a wide bin, the pointer can select the neighbour. With `intersect: true` the full-column hit test gives the right bin in every mode. Proposal for M2: register an interaction mode `bin` through Chart.js's documented custom-mode API from the controller's `afterRegister` hook, and say in the docs to use it, or `intersect: true`, with `index` mode.
5. **Shared borders: the shorter bar skips, not the later one.** Skipping the whole side facing the previous bar removed the taller bar's border where it stands above a shorter neighbour (visible in the S9 image). Now, of two neighbours, the shorter skips its shared side; on a tie, the later one does.
6. **Bin groups need no leader and no cache.** Each member pools the group's raw values and bins them with the first member's options. The edges come out identical and do not depend on the order in which Chart.js updates datasets, so S7 passes with no plugin and no `WeakMap`. The cost is one pooled binning per member.
7. **Types.** `Chart.getDatasetMeta()` is not generic in the chart.js types, so `metaExtensions` cannot make `chart.getDatasetMeta(i).bins` typed. M2 exports a typed `getBins(chart, datasetIndex)` helper instead. `BarControllerDatasetOptions` types its scriptable options with the bar chart's context, so the histogram dataset options replace those keys with `ScriptableContext<'histogram'>`. `Chart<'histogram'>` does not widen to `Chart`, so helpers that take a `Chart` need a cast.

Smaller notes: the first CI attempt hung for 15 minutes installing Playwright's system packages (46 seconds in the earlier run); a re-run passed, and `ci.yml` now has time limits. WebKit runs only on CI, because it needs `libavif16` on this machine. `vite` is now a direct dev dependency, because `import.meta.glob` needs its types; the fixture runner and `pnpm fixtures:update` work as the plan describes.

## Reference checks

### R1: numpy

The latest release is 2.5.5. Compared with 1.26.4, which the M1 section was written against:

- `auto` changed in 2.3.0. Its width is now `min(max(fd, sqrt / 2), sturges)`, where each name is that rule's bin width. With an IQR of 0, `auto` is now `min(sqrt / 2, sturges)` instead of falling back to Sturges.
- For integer arrays a width below 1 is raised to 1. JavaScript has no integer arrays, so this matters only for the P1 integer mode.
- `_get_bin_edges` now refuses a bin count that cannot give finite, increasing edges.
- `sqrt`, `sturges`, `rice`, `scott`, `doane`, `fd` and `stone` are unchanged. `stone` is not in the plugin's rule list.

M1 follows 2.5.5: the goldens are generated with it, and `auto` uses the 2.3 formula. The product plan's success criterion is parity with numpy, so this replaces "the larger count of Sturges and FD; Sturges when the IQR is 0".

### R2: issue reproduction data

All 50 issues were opened; one file per issue is in `test/data/issues/`, with the schema in that folder's `README.md`.

| Data      | Count | Meaning                                                                               |
| --------- | ----- | ------------------------------------------------------------------------------------- |
| original  | 33    | Values copied from the issue or its demo                                              |
| partial   | 3     | Part of the data recovered; the rest rebuilt (hc-23431, hc-11955, d3-134)             |
| synthetic | 14    | No data recoverable; smallest input that shows the same behaviour, reason in the file |

Most synthetic cases are Plotly issues whose data lived on Codepen, which refuses automated reads; JSBin did the same, and one jsfiddle's data file is gone.

Checks made on the agents' files:

- All values taken from issue text were found in that text. Three jsfiddle-sourced arrays (hc-13069, hc-7438, hc-22553) matched an independent read of the demos.
- Of the files whose `expected` states counts for a single dataset, 22 were recomputed under the plugin's rules and match. Two more match on reading: one is right-closed, which the checker does not model, and the other states counts for a variant.

Seven of the product plan's issue summaries are wrong. The tests stay, aimed at what the issue actually shows:

| Issue            | What it is actually about                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Highcharts 14425 | Counts were right; the drawn upper edge of the last bin fell short                        |
| Highcharts 11241 | A request to leave the last bin open, closed by a stale bot, not declined by a maintainer |
| Highcharts 15776 | Empty data failed only together with `title: null`, which maintainers called invalid      |
| Plotly 5848      | The hover label named the right bin but showed a range taken from the data inside it      |
| Plotly 4648      | The bins matched; only the hover start and end labels differed between traces             |
| Plotly 50        | The empty-bin claim was withdrawn; the real bug is grouped traces getting different bins  |
| d3 66            | d3 binned correctly; the example drew every bar with the first bin's width                |

Open questions the data raised, for M1:

- **Width-driven bin count near a whole number.** `floor((max - start) / width) + 1` loses a bin when the division lands just below a whole number: `0.3 / 0.1` is `2.9999999999999996`, which puts the maximum on the last edge, against the plan's rule. M1 needs a tolerance and a test.
- **`binWidth` with `domain`.** The plan does not say whether the bin count uses the data maximum or `domain[1]`. Proposal: `domain[1]`, so the bins cover the domain.
- **`binWidth` beyond `maxBins`** (Plotly 1682 needs 9,001 bins). The plan's rule (warn, then `maxBins` equal bins) keeps every value; the test checks that nothing is dropped.

### R3: name and existing packages

- `chartjs-chart-histogram` is free on npm, as are `@sgratzl/chartjs-chart-histogram`, `@chartjs/chartjs-chart-histogram`, `chartjs-plugin-histogram`, `chart.js-histogram` and `chartjs-histogram`.
- npm search finds no Chart.js histogram chart type. GitHub has one repository, `eastcoastdeveloper/chartjs-histogram` (0 stars, last updated 2025-08-10).
- Chart.js issue #3900 mentions `compute-histogram` (binning only), a stepped-line chart in istio/fortio, and a Chart.js 3.9 fork with variable bar widths. None is a Chart.js 4 chart type.

### R4: Chart.js 5

There is an open "Version 5.0.0" milestone with no due date, 4 open issues and 1 closed, and no v5 branch. The latest release is 4.6.2 (2026-11-23). One milestone item matters here: #10155, "Convert Scale Legacy Callbacks to Plugin Hooks", would retire scale option callbacks such as `afterBuildTicks`, which M2's `binEdgeTicks` uses. M2 should also expose the edge ticks as a plugin hook. The peer range stays below 5.

### R5: product plan claims

- **Chart.js #3900:** open since 2017-02-12, 40 thumbs-up, the most-upvoted open issue (next: #1976 with 29). Maintainers suggested a separate chart-type plugin rather than a core feature.
- **Workaround limits** (product plan section 2), corrected:
  - Default bar widths depend on the smallest gap among data points and ticks, so bars can leave gaps.
  - `barThickness: 'flex'` gives unequal widths, but places edges midway between bar centers, not on bin edges.
  - The tooltip shows whatever x value the user supplied, usually the midpoint.
  - Ticks follow nice numbers, not bin centers; lining them up with edges also needs `offset: false` and `grid.offset: false`.
- **numpy:** the rule list also has `stone`; `auto` is the smaller width of Sturges and FD, with the 2.3 correction above.
- **Plotly:** `cumulative` has `direction` and `currentbin`; `xbins` is uniform `start`, `end`, `size` only, with no edge list; `nbinsx` is a maximum, not an exact count; `histnorm` also has `probability density`; `histfunc` has `count`, `sum`, `avg`, `min`, `max`.
- **d3:** a count is approximate; a thresholds function may return edges or a count; nicing applies only to a count with the default domain; bins are `[x0, x1)` with the last closed.
- **R:** `right = TRUE` and `include.lowest = TRUE` by default; default breaks are Sturges, and a number of breaks is only a suggestion; R plots densities when breaks are unequal.

Sources: `gh issue view 3900 --repo chartjs/Chart.js`; `../Chart.js` at 4.6.2; [numpy histogram_bin_edges](https://numpy.org/doc/stable/reference/generated/numpy.histogram_bin_edges.html) and `numpy/lib/_histograms_impl.py` at v2.5.5; plotly.js `src/traces/histogram/attributes.js`; [d3-array bin](https://d3js.org/d3-array/bin); [R hist](https://stat.ethz.ch/R-manual/R-devel/library/graphics/html/hist.html).
