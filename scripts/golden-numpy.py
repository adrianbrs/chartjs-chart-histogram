"""Writes test/golden/numpy/<dataset>.json from the float64 files of scripts/datasets.ts.

Run by hand when a dataset changes, never in CI:

    node --experimental-strip-types scripts/datasets.ts <directory>
    .venv/bin/python scripts/golden-numpy.py <directory>

Each JSON file holds the numpy version, the dataset size and checksum, and one entry per
configuration: the seven rules, fixed counts of 5 and 10, and the dataset's own cases.
Weighted datasets go to test/golden/numpy/weighted/.
"""

import json
import math
import pathlib
import sys

import numpy as np
from numpy.lib import _histograms_impl as impl

RULES = ['sqrt', 'sturges', 'rice', 'scott', 'fd', 'doane', 'auto']
COUNTS = [5, 10]
# Above this many bins, only the count is recorded.
MAX_RECORDED_BINS = 100_000

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'test' / 'golden' / 'numpy'


def checksum(data: bytes) -> str:
    """FNV-1a over the bytes, as in test/data/datasets.ts."""
    value = 0x811C9DC5
    for byte in data:
        value ^= byte
        value = (value * 0x01000193) & 0xFFFFFFFF
    return f'{value:08x}'


def rule_count(a, rule, value_range):
    """The bin count numpy would use for a rule, without building the edges."""
    first, last = impl._get_outer_edges(a, value_range)
    if value_range is not None:
        a = a[(a >= first) & (a <= last)]
    if a.size == 0:
        return 1
    width = impl._hist_bin_selectors[rule](a, (first, last))
    if not width:
        return 1
    return int(math.ceil((last - first) / width))


def run_case(a, name, bins, value_range):
    entry = {'name': name, 'bins': bins, 'range': value_range}
    # numpy overflows on some inputs (its std squares values near 1e300). Record that as
    # an error instead of a result; the parity test then only checks that this plugin
    # returns finite bins.
    with np.errstate(all='raise'):
        try:
            if isinstance(bins, str):
                count = rule_count(a, bins, value_range)
                if count > MAX_RECORDED_BINS:
                    entry['binCount'] = count
                    entry['skipped'] = f'more than {MAX_RECORDED_BINS} bins'
                    return entry
            counts, edges = np.histogram(a, bins=bins, range=value_range)
        except (FloatingPointError, ValueError) as error:
            entry['error'] = f'{type(error).__name__}: {error}'
            return entry
    entry['edges'] = [float(edge) for edge in edges]
    entry['counts'] = [int(count) for count in counts]
    return entry


def main(directory: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for path in sorted(pathlib.Path(directory).glob('*.f64')):
        raw = path.read_bytes()
        a = np.frombuffer(raw, dtype='<f8')
        extra = json.loads(path.with_suffix('.json').read_text())['cases']
        cases = [run_case(a, rule, rule, None) for rule in RULES]
        cases += [run_case(a, f'bins-{count}', count, None) for count in COUNTS]
        for case in extra:
            value_range = tuple(case['range']) if 'range' in case else None
            cases.append(run_case(a, case['name'], case['bins'], value_range))
        golden = {
            'dataset': path.stem,
            'numpy': np.__version__,
            'n': int(a.size),
            'checksum': checksum(raw),
            'cases': cases,
        }
        target = OUT / f'{path.stem}.json'
        target.write_text(json.dumps(golden, allow_nan=False) + '\n')
        print(f'{target.relative_to(ROOT)}: {len(cases)} cases')
    weighted(pathlib.Path(directory) / 'weighted')


def weighted(directory: pathlib.Path) -> None:
    """Weighted goldens: fixed counts of 5 and 10 and the dataset's explicit edges.

    numpy refuses rules with weights, so there are no rule cases. Counts are sums of
    weights; numpy adds them in another order than this plugin, so they are compared with
    a tolerance.
    """
    out = OUT / 'weighted'
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted(directory.glob('*.weights.f64')):
        stem = path.name[: -len('.weights.f64')]
        raw = (directory / f'{stem}.f64').read_bytes()
        raw_weights = path.read_bytes()
        a = np.frombuffer(raw, dtype='<f8')
        w = np.frombuffer(raw_weights, dtype='<f8')
        edges = json.loads((directory / f'{stem}.json').read_text())['edges']
        cases = []
        for name, bins in [('bins-5', 5), ('bins-10', 10), ('edges', edges)]:
            counts, result = np.histogram(a, bins=bins, weights=w)
            cases.append({
                'name': name,
                'bins': bins,
                'edges': [float(edge) for edge in result],
                'counts': [float(count) for count in counts],
            })
        golden = {
            'dataset': stem,
            'numpy': np.__version__,
            'n': int(a.size),
            'checksum': checksum(raw),
            'weightsChecksum': checksum(raw_weights),
            'cases': cases,
        }
        target = out / f'{stem}.json'
        target.write_text(json.dumps(golden, allow_nan=False) + '\n')
        print(f'{target.relative_to(ROOT)}: {len(cases)} cases')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: golden-numpy.py <directory>')
    main(sys.argv[1])
