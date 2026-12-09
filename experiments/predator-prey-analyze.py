"""
Summarises the predator-prey runs made from experiments/predator-prey-build.ts.

    python experiments/predator-prey-analyze.py [seeds...]      (default: 1 2 3 4 5)

Reads results/<prefix><seed>/generations.csv for the prefixes in PREFIXES (pp-s, pp-nocarn-s,
pp-walls-s, pp-cover-s) and prints, per run and per condition:
- the generations run, and the generation each level died out in, if it did. Runs made with
  --set worldControllerData.restartWhen=noLargeAnimals --max-restarts 0 stop when the carnivores die
  out, in the generation after the last row;
- carn_survived: the generations the carnivores lasted (the whole run if they did not die out);
- mean and coefficient of variation (sd / mean) of plants, herbivores and carnivores over the
  second half of the run (the first half is the transient);
- the lag, in generations, at which the carnivores follow the herbivores best (cross-correlation of
  the detrended series, carnivores lagging 0-5 generations): a positive lag with a clear
  correlation is the Lotka-Volterra signature.
Writes results/predator-prey-summary.csv with one row per run.
"""
import csv
import json
import statistics as st
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "results"
PREFIXES = [("pp-s", "no refuges"), ("pp-nocarn-s", "no carnivores"),
            ("pp-walls-s", "walls (3 x 3 rooms)"), ("pp-cover-s", "cover (2 x 2 blocks)")]
LEVELS = [("plants", "nextPlants"), ("herbivores", "nextAnimalsSmall"), ("carnivores", "nextAnimalsLarge")]


def read(name):
    path = ROOT / name / "generations.csv"
    if not path.exists():
        return None
    with open(path, newline="") as f:
        rows = [r for r in csv.DictReader(f, delimiter=";") if r["run"] == "0"]
    return {label: [int(r[col]) for r in rows] for label, col in LEVELS}


def died_out(series):
    for i, v in enumerate(series):
        if v == 0:
            return i + 1
    return None


def corr(a, b):
    if min(len(a), len(b)) < 3 or st.pstdev(a) == 0 or st.pstdev(b) == 0:
        return float("nan")
    ma, mb = st.fmean(a), st.fmean(b)
    return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / (len(a) * st.pstdev(a) * st.pstdev(b))


def best_lag(prey, pred, max_lag=5):
    # first differences remove slow trends, so the correlation reflects the cycles
    prey, pred = prey[: len(pred)], pred[: len(prey)]
    dp = [b - a for a, b in zip(prey, prey[1:])]
    dq = [b - a for a, b in zip(pred, pred[1:])]
    lags = [(lag, corr(dp[: len(dp) - lag], dq[lag:])) for lag in range(max_lag + 1)]
    return max(lags, key=lambda t: t[1] if t[1] == t[1] else -2)


def summarise(name):
    data = read(name)
    if data is None:
        return None
    n = len(data["plants"])
    half = n // 2
    row = {"run": name, "generations": n}
    summary = json.loads((ROOT / name / "summary.json").read_text())
    stopped = summary["status"] == "extinct" and any(data["carnivores"])
    for label, _ in LEVELS:
        s = data[label]
        tail = s[half:]
        row[f"{label}_died_gen"] = died_out(s) or (n + 1 if label == "carnivores" and stopped else "")
        row[f"{label}_mean"] = round(st.fmean(tail), 1) if tail else ""
        row[f"{label}_cv"] = round(st.pstdev(tail) / st.fmean(tail), 2) if tail and st.fmean(tail) > 0 else ""
    died = row["carnivores_died_gen"]
    row["carn_survived"] = (died - 1 if died else n) if any(data["carnivores"]) else ""
    if any(data["carnivores"]):
        h, c = data["herbivores"][half:], data["carnivores"][half:]
        lag, r = best_lag(h, c)
        row["carn_lag"], row["carn_lag_r"] = lag, round(r, 2)
    else:
        row["carn_lag"], row["carn_lag_r"] = "", ""
    return row


def main():
    seeds = sys.argv[1:] or ["1", "2", "3", "4", "5"]
    rows = []
    for prefix, _ in PREFIXES:
        for seed in seeds:
            row = summarise(f"{prefix}{seed}")
            if row:
                rows.append(row)
    if not rows:
        print("no results found")
        return
    keys = list(rows[0].keys())
    out = ROOT / "predator-prey-summary.csv"
    with open(out, "w", newline="") as f:
        w = csv.DictWriter(f, keys, delimiter=";")
        w.writeheader()
        w.writerows(rows)
    cols = ["run", "generations", "plants_mean", "herbivores_mean", "carnivores_mean",
            "herbivores_cv", "carn_survived", "carn_lag", "carn_lag_r"]
    print(" | ".join(cols))
    for r in rows:
        print(" | ".join(str(r[c]) for c in cols))
    for prefix, label in PREFIXES:
        group = [r for r in rows if r["run"][: -len(r["run"].split("-s")[-1])] == prefix]
        if not group:
            continue
        surv = [r["carn_survived"] for r in group if r["carn_survived"] != ""]
        if surv:
            print(f"{label}: carnivores lasted {sorted(surv)} generations")
        for lvl in ("plants", "herbivores", "carnivores"):
            vals = [r[f"{lvl}_mean"] for r in group if r[f"{lvl}_mean"] != ""]
            if vals:
                print(f"{label}: {lvl} mean {st.fmean(vals):.0f} (sd between seeds {st.pstdev(vals):.0f})")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()
