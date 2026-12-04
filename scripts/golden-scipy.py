"""Writes test/golden/scipy/<dataset>.json from the float64 files of scripts/datasets.ts.

Run by hand when a dataset changes, never in CI:

    node --experimental-strip-types scripts/datasets.ts <directory>
    .venv/bin/python scripts/golden-scipy.py <directory>

Each JSON file holds the scipy version, the dataset size and checksum, and one entry per
configuration: scipy.stats.gaussian_kde with the Scott and Silverman rules, with a fixed
bandwidth, and on a domain, and the normal curve of scipy.stats.norm.fit. Every curve has
POINTS points from 3 bandwidths (or standard deviations) below the smallest value to 3
above the largest, as computeDensity places them. Weighted datasets go to
test/golden/scipy/weighted/.
"""

import json
import math
import pathlib
import sys
from fractions import Fraction

import numpy as np
import scipy
from scipy import stats

POINTS = 128
CUT = 3
# Up to this many values, the exact bandwidth is also recorded (see exact_bandwidth).
MAX_EXACT = 10_000

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'test' / 'golden' / 'scipy'


def checksum(data: bytes) -> str:
    """FNV-1a over the bytes, as in test/data/datasets.ts."""
    value = 0x811C9DC5
    for byte in data:
        value ^= byte
        value = (value * 0x01000193) & 0xFFFFFFFF
    return f'{value:08x}'


def curve(x, y, bandwidth):
    return {
        'x': [float(v) for v in x],
        'y': [float(v) for v in y],
        'bandwidth': None if bandwidth is None else float(bandwidth),
    }


def kde(a, w, bw_method, domain=None):
    """gaussian_kde with a rule name or, for a number, a bandwidth in data units."""
    if domain is not None:
        keep = (a >= domain[0]) & (a <= domain[1])
        a = a[keep]
        w = None if w is None else w[keep]
    if isinstance(bw_method, float):
        # scipy's scalar bw_method is a factor of the data's standard deviation.
        sd = np.sqrt(np.cov(a, aweights=w))
        bw_method = bw_method / sd
    estimate = stats.gaussian_kde(a, bw_method=bw_method, weights=w)
    h = np.sqrt(estimate.covariance[0, 0])
    lo, hi = domain if domain is not None else (a.min() - CUT * h, a.max() + CUT * h)
    x = np.linspace(lo, hi, POINTS)
    return curve(x, estimate(x), h)


def exact_bandwidth(a, w, rule):
    """The rule's bandwidth from the exact weighted sample variance, in rational numbers.

    scipy's own bandwidth loses digits on data with a large mean and a small spread (D26,
    D28); this is the value both implementations aim at.
    """
    xs = [Fraction(float(x)) for x in a]
    ws = [Fraction(1)] * len(xs) if w is None else [Fraction(float(v)) for v in w]
    total = sum(ws)
    mean = sum(v * x for v, x in zip(ws, xs)) / total
    variance = sum(v * (x - mean) ** 2 for v, x in zip(ws, xs)) / total
    neff = total**2 / sum(v * v for v in ws)
    sample = variance / (1 - 1 / neff)
    factor = float(neff) ** -0.2 if rule == 'scott' else (float(neff) * 3 / 4) ** -0.2
    return math.sqrt(sample) * factor


def normal(a, w):
    if w is None:
        mean, sd = stats.norm.fit(a)
    else:
        mean = np.average(a, weights=w)
        sd = np.sqrt(np.average((a - mean) ** 2, weights=w))
    x = np.linspace(a.min() - CUT * sd, a.max() + CUT * sd, POINTS)
    return curve(x, stats.norm.pdf(x, mean, sd), None)


def run_case(name, compute, **options):
    entry = {'name': name, **options}
    # scipy fails on fewer than 2 distinct values (a singular covariance) and overflows on
    # values near 1e300. Record that as an error instead of a result; the parity test then
    # checks that computeDensity returns no curve or a finite one.
    with np.errstate(all='raise'):
        try:
            entry.update(compute())
        except (FloatingPointError, ValueError, np.linalg.LinAlgError) as error:
            entry['error'] = f'{type(error).__name__}: {error}'
    return entry


def cases(a, w):
    lo, hi = float(a.min()), float(a.max())
    width = hi - lo
    result = []
    for rule in ['scott', 'silverman']:
        entry = run_case(rule, lambda: kde(a, w, rule))
        if 'error' not in entry and a.size <= MAX_EXACT:
            entry['exactBandwidth'] = exact_bandwidth(a, w, rule)
        result.append(entry)
    result.append(run_case('normal', lambda: normal(a, w)))
    if w is None:
        # A fixed bandwidth of a tenth of the range, and the middle half of the range.
        h = width / 10
        result.append(run_case('bandwidth', lambda: kde(a, w, h), h=h))
        domain = [lo + width / 4, hi - width / 4]
        result.append(run_case('domain', lambda: kde(a, w, 'scott', domain), domain=domain))
    return result


def main(directory: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for path in sorted(pathlib.Path(directory).glob('*.f64')):
        raw = path.read_bytes()
        a = np.frombuffer(raw, dtype='<f8')
        golden = {
            'dataset': path.stem,
            'scipy': scipy.__version__,
            'n': int(a.size),
            'checksum': checksum(raw),
            'cases': cases(a, None),
        }
        write(OUT / f'{path.stem}.json', golden)
    weighted(pathlib.Path(directory) / 'weighted')


def weighted(directory: pathlib.Path) -> None:
    out = OUT / 'weighted'
    out.mkdir(parents=True, exist_ok=True)
    for path in sorted(directory.glob('*.weights.f64')):
        stem = path.name[: -len('.weights.f64')]
        raw = (directory / f'{stem}.f64').read_bytes()
        raw_weights = path.read_bytes()
        a = np.frombuffer(raw, dtype='<f8')
        w = np.frombuffer(raw_weights, dtype='<f8')
        # As computeDensity does, values with a weight of 0 are left out.
        keep = w > 0
        golden = {
            'dataset': stem,
            'scipy': scipy.__version__,
            'n': int(a.size),
            'checksum': checksum(raw),
            'weightsChecksum': checksum(raw_weights),
            'cases': cases(a[keep], w[keep]),
        }
        write(out / f'{stem}.json', golden)


def write(target: pathlib.Path, golden) -> None:
    target.write_text(json.dumps(golden, allow_nan=False) + '\n')
    print(f'{target.relative_to(ROOT)}: {len(golden["cases"])} cases')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: golden-scipy.py <directory>')
    main(sys.argv[1])
