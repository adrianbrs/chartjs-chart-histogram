// Every dataset option with each kind of valid value; invalid values fail.
import type {ChartDataset} from 'chart.js';
import type {BinCountContext} from 'chartjs-chart-histogram';
import 'chartjs-chart-histogram';

type Dataset = ChartDataset<'histogram'>;

export const valid: Dataset[] = [
  {data: [], bins: 10},
  {data: [], bins: 'sqrt'},
  {data: [], bins: 'sturges'},
  {data: [], bins: 'rice'},
  {data: [], bins: 'scott'},
  {data: [], bins: 'fd'},
  {data: [], bins: 'freedman-diaconis'},
  {data: [], bins: 'square-root'},
  {data: [], bins: 'doane'},
  {data: [], bins: 'auto'},
  {data: [], bins: [0, 10, 20]},
  {data: [], bins: (context: BinCountContext) => Math.ceil(Math.sqrt(context.count))},
  {data: [], binWidth: 5, binStart: 0},
  {data: [], domain: [0, 100]},
  {data: [], closed: 'left'},
  {data: [], closed: 'right'},
  {data: [], maxBins: 500},
  {data: [], stat: 'count'},
  {data: [], stat: 'relative'},
  {data: [], stat: 'percent'},
  {data: [], stat: 'density'},
  {data: [], cumulative: false},
  {data: [], cumulative: 'forward'},
  {data: [], cumulative: 'reverse'},
  {data: [], gap: 2},
  {data: [], source: 0},
  {data: [], source: 'raw-values'},
  {data: [], binGroup: 'releases'},
  {data: [1, 2], weights: [0.5, 2]},
  {data: [{y: 1, n: 3}], weights: 'n'},
  {data: [], onBinsComputed: () => undefined},
  {data: [], backgroundColor: 'red', borderWidth: 1, borderRadius: 4},
  {data: [], id: 'raw-values', hidden: true, order: 1}
];

export const invalid: Dataset[] = [
  // @ts-expect-error a rule name outside the union
  {data: [], bins: 'freedman'},
  // @ts-expect-error closed is 'left' or 'right'
  {data: [], closed: 'both'},
  // @ts-expect-error no such statistic
  {data: [], stat: 'sum'},
  // @ts-expect-error gap is a number of pixels
  {data: [], gap: '2px'},
  // @ts-expect-error cumulative is false, 'forward' or 'reverse'
  {data: [], cumulative: true}
];
