/**
 * Input datasets D01 to D28 of the product plan (section 10), built from seeded
 * generators so that no large file is committed.
 *
 * `scripts/datasets.ts` writes them as float64 files for `scripts/golden-numpy.py`, and the
 * parity test rebuilds them here and checks their size and checksum before comparing.
 * Keep this file free of imports and of TypeScript-only syntax: Node runs it directly
 * with type stripping.
 */

/**
 * One extra numpy configuration for a dataset, beyond the shared ones.
 */
export interface GoldenCase {
  /** Name of the golden entry. */
  name: string;
  /** numpy's `bins`: a count or a rule name. */
  bins: number | string;
  /** numpy's `range`, which is this plugin's `domain`. */
  range?: [number, number];
}

export interface Dataset {
  id: string;
  /** What the dataset is for. */
  purpose: string;
  /** The raw input, as a user would pass it; may hold invalid entries. */
  values: readonly unknown[];
  /** Configurations compared with numpy in addition to the shared ones. */
  cases?: GoldenCase[];
}

/**
 * mulberry32: a small 32-bit generator with a good spread, enough for test data.
 */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Standard normal values by the Box-Muller transform.
 */
export function normal(seed: number, n: number, mean = 0, sd = 1): number[] {
  const next = random(seed);
  const values: number[] = [];
  while (values.length < n) {
    const u = 1 - next();
    const v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    values.push(mean + sd * r * Math.cos(2 * Math.PI * v));
    if (values.length < n) {
      values.push(mean + sd * r * Math.sin(2 * Math.PI * v));
    }
  }
  return values;
}

function uniform(seed: number, n: number, lo: number, hi: number): number[] {
  const next = random(seed);
  return Array.from({length: n}, () => lo + (hi - lo) * next());
}

function repeat(counts: readonly number[]): number[] {
  return counts.flatMap((count, value) => Array<number>(count).fill(value));
}

function build(): Dataset[] {
  const mixture = (() => {
    const pick = random(2020);
    const a = normal(20, 2000, 0, 1);
    const b = normal(21, 2000, 5, 0.5);
    return a.map((value, i) => (pick() < 0.5 ? value : b[i]));
  })();

  return [
    {id: 'D01', purpose: 'Empty state', values: []},
    {id: 'D02', purpose: 'Single value', values: [5]},
    {id: 'D03', purpose: 'Constant data', values: Array<number>(10).fill(3)},
    {id: 'D04', purpose: 'Two values, Plotly 2393', values: [4, 1]},
    {
      id: 'D05',
      purpose: 'Small integer range, uneven frequencies',
      values: repeat([3, 1, 4, 1, 5, 9, 2, 6, 5, 3])
    },
    {id: 'D06', purpose: 'Highcharts 23431 (binWidth 1)', values: [6, 7, 8, 9]},
    {id: 'D07', purpose: 'Highcharts 8554', values: [39, 50, 60]},
    {
      id: 'D08',
      purpose: 'Highcharts 8519, missing bar',
      values: [3.5, 3, 3.2, 3.1, 3.6, 3.9, 3.4, 3.4, 2.9, 3.1, 3.7, 3.4]
    },
    {
      id: 'D09',
      purpose: 'Highcharts 7438, thin-line bars',
      values: [
        -0.0646459395754, 0.0213668330917, 0.0213964638897, 0.00534759358289, 0, 0.0117464825094,
        0.0112554112554
      ]
    },
    {
      // log2(100) = 6.643856189774725 is the value from Highcharts 12077.
      id: 'D10',
      purpose: 'Values with 15 to 17 significant digits, Highcharts 12077',
      values: Array.from({length: 100}, (_, i) => Math.log2(i + 1))
    },
    {
      id: 'D11',
      purpose: 'Highcharts 14425, non-terminating width',
      values: [...Array<number>(34).fill(20), 21, 21, 21, 21]
    },
    {id: 'D12', purpose: 'd3 294', values: [0, 0.07], cases: [{name: 'bins-7', bins: 7}]},
    {
      // 0.3 * 3 is 0.8999999999999999, the value from d3 295.
      id: 'D13',
      purpose: 'd3 295, value beside a threshold',
      values: [0.3 * 3],
      cases: [{name: 'domain-10', bins: 10, range: [0, 1]}]
    },
    {
      id: 'D14',
      purpose: 'd3 282, many bins between two values',
      values: [0.9299999999999999, 1.07],
      cases: [{name: 'bins-500', bins: 500}]
    },
    {
      id: 'D15',
      purpose: 'd3 292, one bin over a domain',
      values: [-1.4, 5.6],
      cases: [{name: 'domain-1', bins: 1, range: [-1.4, 5.6]}]
    },
    {id: 'D16', purpose: 'd3 54, integers 0 to 99', values: Array.from({length: 100}, (_, i) => i)},
    {id: 'D17', purpose: 'Normal, n = 1000, seed 42', values: normal(42, 1000)},
    {id: 'D18', purpose: 'Normal, n = 1e6', values: normal(18, 1_000_000)},
    {
      id: 'D19',
      purpose: 'Log-normal, n = 5000: skewed data, Doane',
      values: normal(19, 5000).map((value) => Math.exp(value))
    },
    {id: 'D20', purpose: 'Mixture of two normals', values: mixture},
    {id: 'D21', purpose: 'Uniform, n = 2000', values: uniform(21, 2000, 0, 1)},
    {
      id: 'D22',
      purpose: 'Normal plus one value at 1e9: outlier and maxBins',
      values: [...normal(22, 1000), 1e9]
    },
    {
      id: 'D23',
      purpose: 'Highcharts 22600, negative values and a null',
      values: [-1, -2, -3, null]
    },
    {
      id: 'D24',
      purpose: 'Mixed valid and invalid entries',
      values: [1, null, NaN, undefined, '2', 'abc', '', Infinity, -Infinity, 3, ' 4 ', 5.5]
    },
    {
      id: 'D25',
      purpose: 'Mostly repeated values, IQR of 0',
      values: [1, 2, 3, ...Array<number>(95).fill(7), 11, 12]
    },
    {
      id: 'D26',
      purpose: 'Values within 1e-12 of 1',
      values: Array.from({length: 21}, (_, i) => 1 + (i - 10) * 1e-13)
    },
    {
      id: 'D27',
      purpose: 'Values near 1e300',
      values: normal(27, 200).map((value) => 1e300 * (1 + 0.1 * value))
    },
    {
      id: 'D28',
      purpose: 'Integers near 2^53',
      values: uniform(28, 500, 0, 1000).map((value) => 2 ** 53 + 2 * Math.floor(value) - 1000)
    }
  ];
}

/**
 * A dataset with one weight per value, compared with numpy's weighted histogram. numpy
 * accepts weights only with a fixed count or explicit edges, so these datasets have no
 * rule cases.
 */
export interface WeightedDataset {
  id: string;
  purpose: string;
  /** Finite numbers only, so that the weights stay aligned with what numpy receives. */
  values: number[];
  weights: number[];
  /** Explicit, unequal edges, some inside the data so that values fall outside. */
  edges: number[];
}

function buildWeighted(): WeightedDataset[] {
  const byId = new Map(build().map((dataset) => [dataset.id, dataset.values as number[]]));
  const seeded = (seed: number, n: number) => uniform(seed, n, 0, 2);
  const derived = (id: string, seed: number, edges: number[]): WeightedDataset => {
    const values = byId.get(id) ?? [];
    return {
      id: `${id}w`,
      purpose: `${id} with seeded weights in [0, 2)`,
      values,
      weights: seeded(seed, values.length),
      edges
    };
  };
  const ages = normal(31, 500, 40, 12).map((value) => Math.round(value));
  const next = random(3131);
  return [
    {
      id: 'D31',
      purpose: 'Values with a weight per value: survey ages and sample weights, some 0',
      values: ages,
      weights: ages.map(() => (next() < 0.1 ? 0 : 0.25 + 3 * next())),
      edges: [18, 25, 35, 45, 55, 65, 80]
    },
    derived('D17', 1701, [-3, -1.5, -0.5, 0, 0.25, 1, 2.5]),
    derived('D20', 2001, [-2, 0, 2, 4, 5, 6]),
    derived('D21', 2101, [0, 0.1, 0.3, 0.6, 1])
  ];
}

let weightedCache: WeightedDataset[] | undefined;

/**
 * The weighted datasets, built once.
 */
export function weightedDatasets(): WeightedDataset[] {
  weightedCache ??= buildWeighted();
  return weightedCache;
}

let cache: Dataset[] | undefined;

/**
 * All datasets, built once.
 */
export function datasets(): Dataset[] {
  cache ??= build();
  return cache;
}

/**
 * The finite numbers of a dataset, in order: what numpy receives.
 */
export function numeric(dataset: Dataset): Float64Array {
  const out: number[] = [];
  for (const value of dataset.values) {
    const number =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim() !== ''
          ? Number(value)
          : NaN;
    if (Number.isFinite(number)) {
      out.push(number);
    }
  }
  return Float64Array.from(out);
}

/**
 * FNV-1a over the little-endian float64 bytes, as hex. `scripts/golden-numpy.py` computes
 * the same over the file it reads.
 */
export function checksum(data: Float64Array): string {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
