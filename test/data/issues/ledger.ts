// Every issue row of the product plan, so that none is lost between milestones. A row is
// `covered` when a spec has a test whose title starts with its id, using the reproduction
// data in test/data/issues/<id>.json; ledger.spec.ts checks both ways. A `p1` row waits
// for a later release, and `later` names the part of a covered row that does.

export interface LedgerRow {
  id: string;
  tracker: string;
  issue: number;
  summary: string;
  status: 'covered' | 'p1';
  /** What a later release adds, for a row that is only partly covered. */
  later?: string;
}

export const ledger: readonly LedgerRow[] = [
  {
    id: 'hc-5883',
    tracker: 'highcharts/highcharts',
    issue: 5883,
    summary: 'Column chart histogram showing spaces between columns',
    status: 'covered'
  },
  {
    id: 'hc-7438',
    tracker: 'highcharts/highcharts',
    issue: 7438,
    summary: 'Histogram breaks on some values',
    status: 'covered'
  },
  {
    id: 'hc-7457',
    tracker: 'highcharts/highcharts',
    issue: 7457,
    summary: "Histogram can't take function as binsNumber argument",
    status: 'covered'
  },
  {
    id: 'hc-7604',
    tracker: 'highcharts/highcharts',
    issue: 7604,
    summary:
      "Histogram bellcurve misaligned with standard deviation X-Axis with changes to chart element's width",
    status: 'covered'
  },
  {
    id: 'hc-8117',
    tracker: 'highcharts/highcharts',
    issue: 8117,
    summary: 'dataLabels.verticalAlign: bottom is not working in Histogram',
    status: 'covered'
  },
  {
    id: 'hc-8519',
    tracker: 'highcharts/highcharts',
    issue: 8519,
    summary: 'Not all data displayed on histogram',
    status: 'covered'
  },
  {
    id: 'hc-8554',
    tracker: 'highcharts/highcharts',
    issue: 8554,
    summary: 'Histogram plot might not show some bins',
    status: 'covered'
  },
  {
    id: 'hc-9128',
    tracker: 'highcharts/highcharts',
    issue: 9128,
    summary: 'Multiple Histogram series with different bin widths do not work correctly',
    status: 'covered'
  },
  {
    id: 'hc-9721',
    tracker: 'highcharts/highcharts',
    issue: 9721,
    summary: 'Cannot create histogram with pre-aggregated chart using column chart',
    status: 'covered'
  },
  {
    id: 'hc-11241',
    tracker: 'highcharts/highcharts',
    issue: 11241,
    summary: "Add 'rightClosed' parameter into histogram.",
    status: 'covered'
  },
  {
    id: 'hc-11955',
    tracker: 'highcharts/highcharts',
    issue: 11955,
    summary:
      'Inverted histogram cuts off the first bar and leaves extra space at the bottom of the axis',
    status: 'covered'
  },
  {
    id: 'hc-12077',
    tracker: 'highcharts/highcharts',
    issue: 12077,
    summary: 'Highcharts histogram crashes page on long decimals',
    status: 'covered'
  },
  {
    id: 'hc-12759',
    tracker: 'highcharts/highcharts',
    issue: 12759,
    summary: 'Histogram binWidth does not apply',
    status: 'covered'
  },
  {
    id: 'hc-13069',
    tracker: 'highcharts/highcharts',
    issue: 13069,
    summary: 'Histogram wrong columns value calculations',
    status: 'covered'
  },
  {
    id: 'hc-14209',
    tracker: 'highcharts/highcharts',
    issue: 14209,
    summary: 'Histogram does not update when empty array passed as new data',
    status: 'covered'
  },
  {
    id: 'hc-14425',
    tracker: 'highcharts/highcharts',
    issue: 14425,
    summary: 'Histogram- inaccuracy in calculating binWidth and binsNumber',
    status: 'covered'
  },
  {
    id: 'hc-15776',
    tracker: 'highcharts/highcharts',
    issue: 15776,
    summary: 'Error when try to generate histogram with empty array data and no title',
    status: 'covered'
  },
  {
    id: 'hc-15819',
    tracker: 'highcharts/highcharts',
    issue: 15819,
    summary: 'Chart update randomly resets its config on histogram charts',
    status: 'covered'
  },
  {
    id: 'hc-15911',
    tracker: 'highcharts/highcharts',
    issue: 15911,
    summary: 'Ticks missing in Histogram',
    status: 'covered'
  },
  {
    id: 'hc-22553',
    tracker: 'highcharts/highcharts',
    issue: 22553,
    summary: 'Histogram final bin size (x2) is incorrect.',
    status: 'covered'
  },
  {
    id: 'hc-22600',
    tracker: 'highcharts/highcharts',
    issue: 22600,
    summary: 'Histogram with null only works with negative and positive numbers',
    status: 'covered'
  },
  {
    id: 'hc-23431',
    tracker: 'highcharts/highcharts',
    issue: 23431,
    summary: 'Histogram bins are [a, b] instead of [a, b)',
    status: 'covered'
  },
  {
    id: 'hc-23857',
    tracker: 'highcharts/highcharts',
    issue: 23857,
    summary: 'getSVG for histogram charts generates toPrecision error',
    status: 'covered'
  },
  {
    id: 'plotly-24',
    tracker: 'plotly/plotly.js',
    issue: 24,
    summary: 'Histogram does not scale to the range of new data on restyle',
    status: 'covered'
  },
  {
    id: 'plotly-50',
    tracker: 'plotly/plotly.js',
    issue: 50,
    summary: 'Dissimilar histogram bins when they should default to all the same',
    status: 'covered'
  },
  {
    id: 'plotly-614',
    tracker: 'plotly/plotly.js',
    issue: 614,
    summary: 'Histograms nbinsx and nbinsy descriptions are wrong',
    status: 'covered'
  },
  {
    id: 'plotly-1229',
    tracker: 'plotly/plotly.js',
    issue: 1229,
    summary: "Single-bar histograms don't respect manual bins specs when data lies in final bin",
    status: 'covered'
  },
  {
    id: 'plotly-1231',
    tracker: 'plotly/plotly.js',
    issue: 1231,
    summary: '`newPlot` does not clear histogram axis type!!!',
    status: 'covered'
  },
  {
    id: 'plotly-1682',
    tracker: 'plotly/plotly.js',
    issue: 1682,
    summary: 'Bug: histogram silently ignores data, when bin size is too small',
    status: 'covered'
  },
  {
    id: 'plotly-1864',
    tracker: 'plotly/plotly.js',
    issue: 1864,
    summary: 'Stacked Histogram not rendering correctly when sample sizes are different',
    status: 'covered'
  },
  {
    id: 'plotly-2020',
    tracker: 'plotly/plotly.js',
    issue: 2020,
    summary: 'Plotly relayout issue when changing height on histograms',
    status: 'covered'
  },
  {
    id: 'plotly-2393',
    tracker: 'plotly/plotly.js',
    issue: 2393,
    summary: 'Wrong histogram for a certain data point',
    status: 'covered'
  },
  {
    id: 'plotly-2722',
    tracker: 'plotly/plotly.js',
    issue: 2722,
    summary: 'Error hiding and redisplaying multiple histograms',
    status: 'covered'
  },
  {
    id: 'plotly-2738',
    tracker: 'plotly/plotly.js',
    issue: 2738,
    summary: 'Hovers on cumulative histograms',
    status: 'covered'
  },
  {
    id: 'plotly-4648',
    tracker: 'plotly/plotly.js',
    issue: 4648,
    summary: 'stacked histograms have different start/end values on hover',
    status: 'covered'
  },
  {
    id: 'plotly-5848',
    tracker: 'plotly/plotly.js',
    issue: 5848,
    summary: 'wrong range in hover info for basic histogram',
    status: 'covered'
  },
  {
    id: 'plotly-6200',
    tracker: 'plotly/plotly.js',
    issue: 6200,
    summary: 'render histograms on log axes with bin edge at 0',
    status: 'covered'
  },
  {
    id: 'plotly-6556',
    tracker: 'plotly/plotly.js',
    issue: 6556,
    summary: 'unexpected histogram bin size behavior',
    status: 'covered'
  },
  {
    id: 'plotly-7502',
    tracker: 'plotly/plotly.js',
    issue: 7502,
    summary:
      "Hover event not triggered on consecutive empty bins (count=0) with `hovermode:'x'` for histogram",
    status: 'covered'
  },
  {
    id: 'plotly-7506',
    tracker: 'plotly/plotly.js',
    issue: 7506,
    summary:
      "bin size becomes 1 (very thin) when data changes with `barmode: 'overlay'` for histogram",
    status: 'covered'
  },
  {
    id: 'd3-46',
    tracker: 'd3/d3-array',
    issue: 46,
    summary: 'How to create histogram with fixed bin width',
    status: 'covered'
  },
  {
    id: 'd3-54',
    tracker: 'd3/d3-array',
    issue: 54,
    summary: 'Histogram merges last two values when last value coincides with the upper threshold',
    status: 'covered'
  },
  {
    id: 'd3-66',
    tracker: 'd3/d3-array',
    issue: 66,
    summary: 'Wrong binning of histogram with default thresholds',
    status: 'covered'
  },
  {
    id: 'd3-134',
    tracker: 'd3/d3-array',
    issue: 134,
    summary: 'd3.bin with date/time values',
    status: 'covered',
    later: 'Date objects as values and edges, and calendar edges from a time scale'
  },
  {
    id: 'd3-245',
    tracker: 'd3/d3-array',
    issue: 245,
    summary: 'First and last thresholds are set to data extent (not explicitly stated limits)',
    status: 'covered'
  },
  {
    id: 'd3-263',
    tracker: 'd3/d3-array',
    issue: 263,
    summary: 'd3.bin can mutate the user-specified thresholds',
    status: 'covered'
  },
  {
    id: 'd3-282',
    tracker: 'd3/d3-array',
    issue: 282,
    summary: 'Missing bin due to floating-point error',
    status: 'covered'
  },
  {
    id: 'd3-292',
    tracker: 'd3/d3-array',
    issue: 292,
    summary:
      'd3.nice(start, stop, 1) returns [-1e308, 1e308] when the interval contains zero, so d3.bin gives NaN bin bounds',
    status: 'covered'
  },
  {
    id: 'd3-294',
    tracker: 'd3/d3-array',
    issue: 294,
    summary: "regression: d3.bin's last bin is twice as wide when the maximum is a threshold",
    status: 'covered'
  },
  {
    id: 'd3-295',
    tracker: 'd3/d3-array',
    issue: 295,
    summary: 'regression: in d3.bin, values next to a threshold go into the wrong bin',
    status: 'covered'
  }
];
