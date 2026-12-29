"""Independent checks using labelled subsets and unordered daily catches.

Run python3 -B tests/oracle.py from the repository root. No third-party packages.
"""
import json
import subprocess
from collections import Counter, defaultdict
from fractions import Fraction
from itertools import combinations, product
from math import comb, factorial, isclose, perm, prod

# Krebs Table 2.2, June 2–15. Count deaths on June 12 and June 14 after the catch.
INDIANA = [
    [10, 0, 0], [27, 0, 0], [17, 0, 0], [7, 0, 0], [1, 0, 0], [5, 0, 0],
    [6, 2, 0], [15, 1, 0], [9, 5, 0], [18, 5, 0], [16, 4, 2], [5, 2, 0],
    [7, 2, 1], [19, 3, 0],
]


def trial(rows_list):
    js = """
      import {readFileSync} from 'node:fs'
      import {analyze} from './engine.mjs'
      import {sunfish} from './examples.mjs'
      const rows = JSON.parse(readFileSync(0, 'utf8'))
      console.log(JSON.stringify([sunfish, rows.map(x => analyze(x))]))
    """
    out = subprocess.run(["node", "--input-type=module", "-e", js], check=True,
                         input=json.dumps(rows_list), text=True, stdout=subprocess.PIPE)
    example, reports = json.loads(out.stdout)
    assert example == INDIANA
    return reports


def labelled(design, n):
    """Count every unordered subset and every removal subset by observed track."""
    result = Counter()

    def visit(live, marked, track):
        if len(track) == len(design):
            result[track] += 1
            return
        c, d = design[len(track)]
        for draw in combinations(live, c):
            catch = set(draw)
            new_track = (*track, len(catch & marked))
            for loss in combinations(draw, d):
                visit(live.difference(loss), (marked | catch).difference(loss), new_track)

    visit(set(range(n)), set(), ())
    return result


def choices(n, seen, lost, caught):
    """Unnormalised hypergeometric kernel, once per day."""
    old = seen - lost
    unseen = n - seen
    for repeats in range(max(0, caught - unseen), min(old, caught) + 1):
        yield repeats, comb(old, repeats) * comb(unseen, caught - repeats)


def enumerate_tracks(design, n):
    table = {(): 1}
    draws = lost = 0
    for c, d in design:
        table = {(*track, k): mass * w
                 for track, mass in table.items()
                 for k, w in choices(n, draws - sum(track), lost, c)}
        lost += d
        draws += c
    return table


def limits(design):
    lost = minimum = total = 0
    for c, d in design:
        minimum = max(minimum, lost + c)
        lost += d
        total += c
    return minimum, total


def distribution(design, n):
    """Count histories by final unique total. Check normalisation at every day."""
    ways = {0: 1}
    lost, size = 0, 1
    for c, d in design:
        size *= comb(n - lost, c)
        updated = Counter()
        for u, mass in ways.items():
            for k, w in choices(n, u, lost, c):
                updated[u + c - k] += mass * w
        ways = updated
        assert sum(ways.values()) == size
        lost += d
    return ways, size


def exact_grid(design):
    """Linear N scan for small designs through the last finite upper boundary."""
    minimum, total = limits(design)
    first, last = {}, {}
    coverage = []
    for n in range(minimum, 2001):
        ways, size = distribution(design, n)
        below = included = 0
        for u in sorted(ways):
            above = size - below - ways[u]
            if 40 * max(below, above) < 39 * size:
                first.setdefault(u, n)
                last[u] = n
                included += ways[u]
            below += ways[u]
        if n <= 20 or n in (30, 40, 50, 100):
            coverage.append(Fraction(included, size))
        if n >= 100 and 40 * ways[total] >= 39 * size:
            break
    else:
        raise AssertionError("scan budget exhausted")
    last[total] = None
    return {u: (first[u], last[u]) for u in range(minimum, total + 1)}, coverage


def check_tracks(design, tracks, n, intervals):
    """Compute exact discrepancy tail by literal comparison against every track."""
    total = sum(c for c, _ in design)
    groups = defaultdict(list)
    for track, weight in tracks.items():
        groups[sum(track)].append((track, weight))
    results = []
    for count, group in groups.items():
        paths = sum(w for t, w in group)
        weights = [sum(w * sum(t[:j + 1]) for t, w in group) for j in range(len(design))]
        offsets = {t: [abs(paths * sum(t[:j + 1]) - v) for j, v in enumerate(weights)]
                   for t, w in group}
        u = total - count
        for t, w in group:
            peak = max(offsets[t])
            tail = sum(b for a, b in group if max(offsets[a]) >= peak)
            results.append(([[c, k, d] for (c, d), k in zip(design, t)],
                            intervals[u], paths, weights, tail, offsets[t].index(peak), n))
    assert len(results) == len(tracks)
    return results


def compare(report, case):
    rows, interval, paths, weights, tail, peak, n = case
    u = sum(c - k for c, k, _ in rows)
    assert report["rows"] == rows and report["distinct"] == u
    assert (report["lower"], report["upper"]) == interval, (rows, report, interval)
    # Convert unordered subsets to ordered draws then erase individual labels.
    factor = Fraction(prod(factorial(c) for c, k, d in rows), perm(n, u))
    assert int(report["paths"]) == paths * factor
    assert int(report["tail"]) == tail * factor
    assert report["peak"] == peak
    assert isclose(report["p"], tail / paths, rel_tol=1e-12)
    assert len(report["series"]) == len(rows)
    marked = observed = numerator = 0
    for (c, k, d), weight, point in zip(rows, weights, report["series"]):
        observed += k
        numerator += c * marked
        assert point["marked"] == marked and point["observed"] == observed
        assert int(point["weight"]) == weight * factor
        assert isclose(point["expected"], weight / paths, rel_tol=1e-12)
        marked += c - k - d
    assert report["numerator"] == numerator
    assert report["repeats"] == observed and report["total"] == observed + u
    assert report["removals"] == u - marked
    assert report["schnabel"] == (numerator / observed if observed else None)


def indiana():
    """Day-level path counts and first moments at N = observed unique count."""
    design = [(c, d) for c, k, d in INDIANA]
    n = sum(c - k for c, k, d in INDIANA)
    assert n == 138 and limits(design)[1] == 162

    def first_true(upper):
        lo, hi = n - 1, 2000
        while hi - lo > 1:
            mid = (lo + hi) // 2
            dist, mass = distribution(design, mid)
            if upper:
                ok = sum(w for u, w in dist.items() if u <= n) * 40 <= mass
            else:
                ok = sum(w for u, w in dist.items() if u >= n) * 40 > mass
            if ok:
                hi = mid
            else:
                lo = mid
        assert hi < 2000
        return hi

    interval = first_true(False), first_true(True) - 1
    moments = {0: [1]}
    kernels = []
    draws = lost = 0
    for i, (c, d) in enumerate(design):
        draws += c
        updated = defaultdict(lambda: [0] * (i + 2))
        edges = []
        for seen, vector in moments.items():
            for k, w in choices(n, seen, lost, c):
                u = seen + c - k
                edges.append((seen, u, w))
                for j, val in enumerate(vector):
                    updated[u][j] += val * w
                updated[u][-1] += (draws - u) * w * vector[0]
        moments = updated
        kernels.append((draws, edges))
        lost += d
    paths, *weights = moments[n]
    observed = [sum(k for _, k, _ in INDIANA[:j+1]) for j in range(len(design))]
    errors = [abs(x * paths - v) for x, v in zip(observed, weights)]
    peak = max(errors)
    # Count paths that never reach the observed maximum, with ties excluded.
    inside = {0: 1}
    for (draws, edges), v in zip(kernels, weights):
        new = Counter()
        for before, after, w in edges:
            if abs((draws - after) * paths - v) < peak:
                new[after] += w * inside.get(before, 0)
        inside = new
    return INDIANA, interval, paths, weights, paths - inside[n], errors.index(peak), n


def main():
    if not __debug__:
        raise RuntimeError("run without -O")
    options = [(c, d) for c in (1, 2) for d in range(c+1)]
    cases, coverage = [], []
    designs = histories = 0
    for design in product(options, options, options, [(1, 0), (2, 0)]):
        minimum, total = limits(design)
        if minimum > 4:
            continue
        labels = labelled(design, 4)
        variants = prod(comb(c, d) for c, d in design)
        assert labels == {t: w * variants for t, w in enumerate_tracks(design, 4).items()}
        histories += sum(labels.values())
        designs += 1
        intervals, probs = exact_grid(design)
        coverage.extend(probs)
        cases.extend(check_tracks(design, enumerate_tracks(design, total), total, intervals))
    assert designs == 164 and min(coverage) >= Fraction(95, 100)
    print(f"{designs} designs, N=4, {histories} labelled histories, {len(cases)} tracks")
    print(f"Coverage over {len(coverage)} grid points, minimum {min(coverage)} = {float(min(coverage)):.8f}")
    field = indiana()
    cases.append(field)
    print("Indiana", field[1], "peak day", field[-2] + 1, "p", field[4] / field[2])
    reports = trial([case[0] for case in cases])
    assert len(reports) == len(cases)
    assert reports[-1]["numerator"] == 10740
    for case, report in zip(cases, reports):
        compare(report, case)
    print("All exact endpoints, moments, ordered path counts and inclusive tails matched.")


if __name__ == "__main__":
    main()
