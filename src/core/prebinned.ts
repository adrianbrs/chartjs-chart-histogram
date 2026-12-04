import {commonWidth} from './edges.js';
import {readCumulative, readStat, warner} from './options.js';
import {toNumber} from './sanitize.js';
import {applyStat} from './stat.js';
import type {BinOptions, BinResult} from './types.js';

/** One pre-binned record: a bin from `x0` to `x1` that holds `y`. */
export interface BinRecord {
  x0: number;
  x1: number;
  y: number;
}

/** The options that apply to pre-binned records. Binning options have no effect. */
export type RecordOptions = Pick<BinOptions, 'stat' | 'cumulative' | 'onWarn'>;

/**
 * Two edges closer than this share of the wider bin are the same edge. Records written
 * by other code often carry float noise, such as 0.30000000000000004 next to 0.3.
 */
const TOUCH = 1e-9;

/**
 * Turns pre-binned records into the shape `computeBins` returns.
 *
 * A record is dropped and counted in `dropped` when a field is not a finite number, when
 * `x0 >= x1`, or when `y` is negative. The rest are sorted by `x0` (a copy; the input is
 * not changed). A record that overlaps the one before it is dropped with the warning
 * `invalid-prebinned`. A gap between two records becomes a bin with a count of 0, so the
 * edges stay one increasing array. `stat` and `cumulative` apply as for `computeBins`.
 * @param records - the records, in any order
 * @param options - `stat`, `cumulative` and `onWarn`
 */
export function binsFromRecords(
  records: ArrayLike<unknown>,
  options: RecordOptions = {}
): BinResult {
  const warn = warner(options.onWarn);
  const stat = readStat(options.stat, warn);
  const cumulative = readCumulative(options.cumulative, warn);

  const valid: BinRecord[] = [];
  for (let i = 0; i < records.length; i++) {
    const record = readRecord(records[i]);
    if (record) {
      valid.push(record);
    }
  }
  valid.sort((a, b) => a.x0 - b.x0);

  const edges: number[] = [];
  const counts: number[] = [];
  let overlaps = 0;
  for (const record of valid) {
    if (edges.length === 0) {
      edges.push(record.x0, record.x1);
      counts.push(record.y);
      continue;
    }
    const end = edges[edges.length - 1];
    const noise = TOUCH * Math.max(record.x1 - record.x0, end - edges[edges.length - 2]);
    if (record.x0 < end - noise) {
      overlaps++;
      continue;
    }
    if (record.x0 > end + noise) {
      // A gap: an empty bin up to this record.
      edges.push(record.x0);
      counts.push(0);
    }
    edges.push(record.x1);
    counts.push(record.y);
  }
  if (overlaps > 0) {
    warn(
      'invalid-prebinned',
      `${String(overlaps)} records overlap the record before them; they are dropped.`
    );
  }

  const width = edges.length > 1 ? commonWidth(edges) : null;
  return {
    edges,
    counts,
    values: applyStat(counts, edges, stat, cumulative),
    width: width !== null && Number.isFinite(width) ? width : null,
    rule: 'records',
    dropped: records.length - (valid.length - overlaps)
  };
}

/** One record, or `null` when it is not a valid one. */
function readRecord(entry: unknown): BinRecord | null {
  if (typeof entry !== 'object' || entry === null) {
    return null;
  }
  const {x0, x1, y} = entry as Record<string, unknown>;
  const record = {x0: toNumber(x0), x1: toNumber(x1), y: toNumber(y)};
  // NaN fails every comparison, so one test covers non-finite fields too.
  return record.x0 < record.x1 && record.y >= 0 ? record : null;
}
