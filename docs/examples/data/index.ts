// Sample data for the docs examples. Seeded, so every visit draws the same charts.

/** A small seeded generator (mulberry32) returning numbers in [0, 1). */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `n` normal values with the given mean and standard deviation (Box-Muller). */
export function normal(n: number, mean = 0, sd = 1, seed = 1): number[] {
  const next = random(seed);
  return Array.from({length: n}, () => {
    const u = 1 - next();
    const v = next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  });
}

const round = (value: number, digits = 1) => Number(value.toFixed(digits));

/** Heights of 500 adults, in centimetres. */
export const heights = normal(500, 170, 9, 7).map((value) => round(value));

/** 1,000 page response times in milliseconds: skewed, with a long right tail. */
export const responseTimes = normal(1000, 5.2, 0.45, 11).map((value) =>
  Math.round(Math.exp(value))
);

/** Waiting times between eruptions of a geyser, in minutes: two clusters. */
export const waitingTimes = [...normal(180, 54, 5.5, 21), ...normal(270, 80, 6, 22)].map((value) =>
  round(value)
);

/** Test scores of two classes, 0 to 100. */
export const classA = normal(120, 68, 11, 31).map((value) => Math.min(100, Math.round(value)));
export const classB = normal(140, 75, 9, 32).map((value) => Math.min(100, Math.round(value)));

/** Load times of the same page in two releases, in milliseconds. */
export const releaseOld = normal(400, 420, 70, 41).map((value) => Math.round(value));
export const releaseNew = normal(400, 360, 55, 42).map((value) => Math.round(value));

/** Daily orders: the order value in euros and the number of orders at that value. */
export const orders = Array.from({length: 60}, (_, i) => ({
  value: 5 + i * 2.5,
  orders: Math.round(40 * Math.exp(-((i - 18) ** 2) / 120) + 3)
}));

/** Readings of a sensor over time, as `{x: second, y: temperature}` points. */
export const readings = normal(240, 21.5, 1.2, 51).map((y, x) => ({x, y: round(y, 2)}));

/** The mean of some values. */
export function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The sample standard deviation of some values. */
export function sd(values: readonly number[]): number {
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1));
}

/** The median of some values. */
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
