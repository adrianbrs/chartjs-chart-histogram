# Issue reproduction data

One file per bug report from the Highcharts, Plotly and d3-array trackers that the product plan turns into a regression test. They were collected in milestone M0 (see `docs/dev/m0-findings.md`) so a test can be written without reading the issue again. Milestone M5 adds `ledger.ts`, which checks that every file has a test.

The `id` is the tracker prefix plus the issue number: `hc-12077` (highcharts/highcharts), `plotly-1229` (plotly/plotly.js), `d3-54` (d3/d3-array).

## Fields

| Field                                             | Meaning                                                                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `tracker`, `issue`, `url`, `title`, `state` | Which issue, and its state when read on 2026-12-03                                                                                                |
| `summary`                                         | What went wrong, in one sentence                                                                                                                  |
| `planSummaryAccurate`, `planSummaryNote`          | Whether the product plan's one-line summary matches the issue; if not, what the issue is about                                                    |
| `kind`                                            | `binning`, `rendering`, `interaction`, `lifecycle` or `api`                                                                                       |
| `data`                                            | `original` (copied from the issue or its demo), `partial` or `synthetic`                                                                          |
| `dataSource`, `syntheticReason`                   | Where the values came from; for partial or synthetic data, why and how they were built                                                            |
| `values`                                          | The raw values, in order, as the reporter gave them; `null` when `datasets` is used                                                               |
| `datasets`                                        | For several series: `[{label, values, options}]`. Two files (hc-5883, hc-9721) hold pre-binned `{x0, x1, y}` records in `datasets[].data` instead |
| `originalOptions`                                 | Options in the library's own terms (Highcharts `binsNumber`, Plotly `xbins`, d3 `thresholds`)                                                     |
| `options`                                         | The same, as this plugin's dataset options; `null` when there is no equivalent (see `notes`)                                                      |
| `reproduction`                                    | Steps beyond the data: an update, a resize, a hover                                                                                               |
| `observed`                                        | What the library did                                                                                                                              |
| `expected`                                        | What this plugin must do, per its binning rules                                                                                                   |
| `notes`                                           | Variants and anything else a test author needs                                                                                                    |

## Caveats

- Values copied from code keep every digit as written. Parsing drops trailing zeros: hc-7438's `0.00000000000` reads as `0`.
- hc-7457 stores its `bins` function as source text, `"() => 5"`.
- In synthetic cases the dataset options were chosen to give exact counts; they are not from the issue.
- `expected` was written before the M1 binning exists. Where it depends on a rule M1 may refine (Sturges, `auto`, `binWidth` near a whole number, `binWidth` with `domain`), check it against M1's specification.
