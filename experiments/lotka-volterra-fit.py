"""
Fits a Lotka-Volterra food chain (plants P, herbivores H, carnivores C) to logged runs of
"sim aula6 estable.sim". Notes in Spanish: experiments/lotka-volterra-notes.md.

    dP/dt = r P (1 - P/K) - a1 P H
    dH/dt = e1 a1 P H - a2 H C - m1 H
    dC/dt = e2 a2 H C - m2 C

Time unit: one generation (100 steps). Runs, one per seed:

    npm run sim -- --base "public/demo-scenarios/sim aula6 estable.sim" --generations 200 \
      --max-restarts 0 --seed 1 --log --set constants.LOG_EVERY_N_STEPS=10 \
      --set constants.LOG_LOCALE_STRING='"en-US"' --name lv-s1

    python experiments/lotka-volterra-fit.py results/lv-s1 results/lv-s2 results/lv-s3

Method A measures every rate from the counts of births and deaths by cause in log-species.csv
(they add up within a generation, so the row of step 100 has the whole generation).
Method B regresses the per-capita growth rate ln(N[t+1]/N[t]) on the populations.
Writes lotka-volterra.svg next to this script.
"""
import csv
import math
import os
import sys

import numpy as np

SKIP = 5  # first generations left out: the start-up transient
LEVELS = {"plant": "P", "animal_small": "H", "animal_large": "C"}


def read_run(folder):
    """per generation: mean alive, births, deaths by cause, of each level"""
    rows = list(csv.DictReader(open(os.path.join(folder, "log-species.csv"), encoding="utf-8"), delimiter=";"))
    gens = {}
    for row in rows:
        level = LEVELS.get(row["trophicLevel"])
        if level is None:
            continue
        g = gens.setdefault(int(row["generation"]), {})
        d = g.setdefault(level, {"alive": [], "born": 0, "died": 0, "attacked": 0})
        d["alive"].append(int(row["alive"]))
        if int(row["step"]) == 100:  # cumulative counts of the whole generation
            d["born"] = int(row["born"])
            d["died"] = int(row["died"])
            d["attacked"] = round(int(row["died"]) * float(row["pctDeathAttacked"] or 0) / 100)
            d["end"] = int(row["alive"])
    out = []
    for gen in sorted(gens):
        g = gens[gen]
        if any(level not in g or "end" not in g[level] for level in "PHC"):
            continue
        rec = {"gen": gen}
        for level in "PHC":
            d = g[level]
            rec[level] = float(np.mean(d["alive"]))
            rec[level + "end"] = d["end"]
            rec[level + "born"] = d["born"]
            rec[level + "died"] = d["died"]
            rec[level + "attacked"] = d["attacked"]
        out.append(rec)
    return out


def method_a(data):
    s = lambda f: sum(f(r) for r in data)
    a1 = s(lambda r: r["Pattacked"]) / s(lambda r: r["P"] * r["H"])
    e1 = s(lambda r: r["Hborn"]) / s(lambda r: r["Pattacked"])
    m1 = s(lambda r: r["Hdied"] - r["Hattacked"]) / s(lambda r: r["H"])
    a2 = s(lambda r: r["Hattacked"]) / s(lambda r: r["H"] * r["C"])
    e2 = s(lambda r: r["Cborn"]) / s(lambda r: r["Hattacked"])
    m2 = s(lambda r: r["Cdied"]) / s(lambda r: r["C"])
    # plants: net growth without herbivory per plant = r (1 - P/K), linear in P
    y = np.array([(r["Pborn"] - (r["Pdied"] - r["Pattacked"])) / r["P"] for r in data])
    x = np.array([r["P"] for r in data])
    slope, intercept = np.polyfit(x, y, 1)
    r_, K = intercept, -intercept / slope
    return dict(r=r_, K=K, a1=a1, e1=e1, m1=m1, a2=a2, e2=e2, m2=m2)


def functional_response(data):
    """kills per carnivore per generation against H: linear (LV) and Holling type II"""
    H = np.array([r["H"] for r in data])
    k = np.array([r["Hattacked"] / r["C"] for r in data])
    a_lin = float(np.sum(H * k) / np.sum(H * H))
    # Holling II: k = a H / (1 + a h H), least squares by a grid search over a and h
    best = None
    for h in np.linspace(0, 1, 201):
        for a_try in np.linspace(0.001, 0.2, 200):
            pred = a_try * H / (1 + a_try * h * H)
            err = float(np.sum((pred - k) ** 2))
            if best is None or err < best[0]:
                best = (err, a_try, h)
    err_lin = float(np.sum((a_lin * H - k) ** 2))
    tot = float(np.sum((k - k.mean()) ** 2))
    return dict(a_lin=a_lin, r2_lin=1 - err_lin / tot, a_hol=best[1], h_hol=best[2], r2_hol=1 - best[0] / tot), H, k


def method_b(runs):
    """ln(N[t+1]/N[t]) regressed on the mean populations of generation t"""
    X = {"P": [], "H": [], "C": []}
    Y = {"P": [], "H": [], "C": []}
    for data in runs:
        for a, b in zip(data, data[1:]):
            if b["gen"] != a["gen"] + 1:
                continue
            for level in "PHC":
                if a[level + "end"] > 0 and b[level + "end"] > 0:
                    Y[level].append(math.log(b[level + "end"] / a[level + "end"]))
                    X[level].append(a)
    fits = {}
    designs = {"P": ["P", "H"], "H": ["P", "C"], "C": ["H"]}
    for level, cols in designs.items():
        A = np.array([[1.0] + [r[c] for c in cols] for r in X[level]])
        y = np.array(Y[level])
        coef, *_ = np.linalg.lstsq(A, y, rcond=None)
        pred = A @ coef
        r2 = 1 - np.sum((y - pred) ** 2) / np.sum((y - y.mean()) ** 2)
        fits[level] = (dict(zip(["const"] + cols, coef)), r2)
    return fits


def equilibrium(p):
    H = p["m2"] / (p["e2"] * p["a2"])
    P = p["K"] * (1 - p["a1"] * H / p["r"])
    C = (p["e1"] * p["a1"] * P - p["m1"]) / p["a2"]
    return P, H, C


def jacobian_period(p, P, H, C):
    J = np.array([
        [p["r"] * (1 - 2 * P / p["K"]) - p["a1"] * H, -p["a1"] * P, 0],
        [p["e1"] * p["a1"] * H, p["e1"] * p["a1"] * P - p["a2"] * C - p["m1"], -p["a2"] * H],
        [0, p["e2"] * p["a2"] * C, p["e2"] * p["a2"] * H - p["m2"]],
    ])
    eig = np.linalg.eigvals(J)
    complex_ = [z for z in eig if abs(z.imag) > 1e-9]
    if not complex_:
        return eig, None, None
    z = max(complex_, key=lambda z: z.imag)
    return eig, 2 * math.pi / abs(z.imag), z.real


def simulate(p, P, H, C, gens, dt=0.01):
    out = []
    steps = int(1 / dt)
    for _ in range(gens):
        out.append((P, H, C))
        for _ in range(steps):
            dP = p["r"] * P * (1 - P / p["K"]) - p["a1"] * P * H
            dH = p["e1"] * p["a1"] * P * H - p["a2"] * H * C - p["m1"] * H
            dC = p["e2"] * p["a2"] * H * C - p["m2"] * C
            P, H, C = max(P + dt * dP, 0), max(H + dt * dH, 0), max(C + dt * dC, 0)
    return out


def observed_period(series):
    """mean distance between peaks of the autocorrelation"""
    x = np.array(series) - np.mean(series)
    ac = np.correlate(x, x, "full")[len(x) - 1:]
    ac /= ac[0]
    for lag in range(2, len(ac) - 1):
        if ac[lag] > ac[lag - 1] and ac[lag] >= ac[lag + 1] and ac[lag] > 0:
            return lag
    return None


def svg(runs, p, eq, fr, Hs, ks, model):
    W, Hh = 900, 760
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{Hh}" font-family="sans-serif" font-size="12">',
             '<rect width="100%" height="100%" fill="white"/>']
    colors = {"P": "#3a8a3a", "H": "#d07a00", "C": "#b02020"}
    names = {"P": "Plantas ÷ 20", "H": "Herbívoros", "C": "Carnívoros"}
    scale = {"P": 1 / 20, "H": 1, "C": 1}

    def panel(x0, y0, w, h, title, xmax, ymax, xlabel, ylabel):
        parts.append(f'<text x="{x0}" y="{y0 - 8}" font-weight="bold" font-size="13">{title}</text>')
        parts.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#999"/>')
        parts.append(f'<text x="{x0 + w / 2}" y="{y0 + h + 30}" text-anchor="middle">{xlabel}</text>')
        parts.append(f'<text x="{x0 - 38}" y="{y0 + h / 2}" text-anchor="middle" transform="rotate(-90 {x0 - 38} {y0 + h / 2})">{ylabel}</text>')
        for i in range(5):
            v = xmax * i / 4
            parts.append(f'<text x="{x0 + w * i / 4}" y="{y0 + h + 14}" text-anchor="middle" fill="#555">{v:.0f}</text>')
            v = ymax * i / 4
            parts.append(f'<text x="{x0 - 4}" y="{y0 + h - h * i / 4 + 4}" text-anchor="end" fill="#555">{v:.0f}</text>')
        return lambda x, y: (x0 + w * x / xmax, y0 + h - h * min(y, ymax) / ymax)

    def line(pts, color, width=1.5, dash=""):
        d = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        parts.append(f'<polyline points="{d}" fill="none" stroke="{color}" stroke-width="{width}" {dash}/>')

    # 1: time series of seed 1 and the model from the same start
    data = runs[0]
    ymax = max(max(r["H"] for r in data), max(r["C"] for r in data), max(r["P"] / 20 for r in data)) * 1.05
    T = panel(70, 40, 800, 260, "Simulación (línea) y modelo de Lotka-Volterra ajustado (discontinua), semilla 1", 200, ymax, "generación", "individuos")
    for level in "PHC":
        line([T(r["gen"], r[level] * scale[level]) for r in data], colors[level])
        line([T(data[0]["gen"] + i, m["PHC".index(level)] * scale[level]) for i, m in enumerate(model)], colors[level], 1.2, 'stroke-dasharray="5,4"')
        parts.append(f'<text x="{780}" y="{60 + 16 * "PHC".index(level)}" fill="{colors[level]}">{names[level]}</text>')
    # 2: functional response
    T = panel(70, 400, 360, 280, "Presas cazadas por carnívoro y generación", max(Hs) * 1.05, max(ks) * 1.1, "herbívoros (media de la generación)", "herbívoros cazados / carnívoro")
    for x, y in zip(Hs, ks):
        cx, cy = T(x, y)
        parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="2" fill="#555" fill-opacity="0.45"/>')
    xs = np.linspace(0, max(Hs), 60)
    line([T(x, fr["a_lin"] * x) for x in xs], "#b02020", 2)
    line([T(x, fr["a_hol"] * x / (1 + fr["a_hol"] * fr["h_hol"] * x)) for x in xs], "#2060b0", 2)
    parts.append(f'<text x="80" y="420" fill="#b02020">Lotka-Volterra (lineal) R² = {fr["r2_lin"]:.2f}</text>')
    parts.append(f'<text x="80" y="436" fill="#2060b0">Holling tipo II R² = {fr["r2_hol"]:.2f}</text>')
    # 3: phase plane H-C
    hm = max(max(r["H"] for r in d) for d in runs) * 1.05
    cm = max(max(r["C"] for r in d) for d in runs) * 1.05
    T = panel(510, 400, 360, 280, "Plano de fases herbívoros–carnívoros", hm, cm, "herbívoros", "carnívoros")
    for d, c in zip(runs, ["#888", "#bbb", "#ddd"]):
        line([T(r["H"], r["C"]) for r in d], c, 1)
    cx, cy = T(eq[1], eq[2])
    parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="6" fill="none" stroke="#b02020" stroke-width="2.5"/>')
    parts.append(f'<text x="{cx + 9:.1f}" y="{cy - 6:.1f}" fill="#b02020">equilibrio del modelo</text>')
    parts.append("</svg>")
    return "\n".join(parts)


def main():
    folders = sys.argv[1:]
    runs = [[r for r in read_run(f) if r["gen"] > SKIP] for f in folders]
    data = [r for run in runs for r in run]
    print(f"{len(folders)} runs, {len(data)} generations (from generation {SKIP + 1})\n")

    p = method_a(data)
    print("Method A (measured from births and deaths), per generation:")
    for k, v in p.items():
        print(f"  {k:3s} = {v:.6g}")
    fr, Hs, ks = functional_response(data)
    print(f"\nFunctional response of the carnivores: linear a2 = {fr['a_lin']:.4f} (R² {fr['r2_lin']:.2f}); "
          f"Holling II a = {fr['a_hol']:.4f}, handling h = {fr['h_hol']:.3f} gen (R² {fr['r2_hol']:.2f})")

    eq = equilibrium(p)
    means = [float(np.mean([r[l] for r in data])) for l in "PHC"]
    print("\nEquilibrium of the model vs mean of the simulation:")
    for l, e, m in zip("PHC", eq, means):
        print(f"  {l}: model {e:8.1f}   simulation {m:8.1f}")
    eig, period, damping = jacobian_period(p, *eq)
    print(f"\nEigenvalues at the equilibrium: {', '.join(f'{z.real:.3f}{z.imag:+.3f}i' for z in eig)}")
    if period:
        print(f"Model period: {period:.1f} gen; real part {damping:.3f}/gen "
              f"({'damped: cycles fade out' if damping < 0 else 'growing'})")
    obs = [observed_period([r["H"] for r in run]) for run in runs]
    print(f"Observed period of the herbivores (autocorrelation): {obs} gen")

    print("\nMethod B (regression of ln(N[t+1]/N[t]) on the populations):")
    for level, (coef, r2) in method_b(runs).items():
        print(f"  {level}: " + ", ".join(f"{k} {v:+.5g}" for k, v in coef.items()) + f"   R² {r2:.2f}")

    start = runs[0][0]
    model = simulate(p, start["P"], start["H"], start["C"], len(runs[0]))
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lotka-volterra.svg")
    open(out, "w", encoding="utf-8").write(svg(runs, p, eq, fr, Hs, ks, model))
    print(f"\nFigure: {out}")


if __name__ == "__main__":
    main()
