"""Check the Joule Box against CoolProp 7.2.0, the JANAF heats of formation and SymPy.

Run python3 oracle/joule_box.py with Node.js on PATH. It asks the JavaScript for
its values and works out the same ones another way: ideal-gas heat capacities and
vapour pressures from CoolProp, heating values from the table below, flame
temperatures by solving the energy balance with those heat capacities, and the
formulas inside one step by calculus. Every limit is a little above what is found.
"""
import json
import math
from pathlib import Path
import subprocess

import CoolProp.CoolProp as CP
import sympy as sp

ROOT = Path(__file__).resolve().parents[1]
R = 8.314462618
GASES = ["Nitrogen", "Oxygen", "Water", "CarbonDioxide", "Hydrogen", "Ethanol", "Methane"]
# Heats of formation at 298.15 K and 1 bar, kJ/mol: NIST-JANAF, 4th ed. (1998); ethanol: NIST Chemistry WebBook.
FORM = {"Nitrogen": 0, "Oxygen": 0, "Water": -241.826, "CarbonDioxide": -393.522, "Hydrogen": 0, "Ethanol": -234.0, "Methane": -74.873}
GRID = [350, 500, 800, 1200, 1500, 1800, 2200]

EVALUATE = """
import { readFileSync } from "node:fs";
import { gases, fires, matter, AIR, N2, O2, H2, SPIRIT, WOODGAS, METHANE, WATER, NITROGEN, DRYICE, ETHANOL, energy, vapourPressure, latent, boilingPoint } from "./js/joule-data.js";
import { JouleBox } from "./js/joule-box.js";
const { grid, water, ice, nitrogen, ethanol, rich } = JSON.parse(readFileSync(0, "utf8"));
const u = (it, T) => it.e + it.a * T + it.b * T * T / 2, T0 = 298.15;
const warm = [...gases.slice(0, 6), gases[METHANE]].map((it) => grid.map((T) => u(it, T) - u(it, 300)));
const p = (kind, list, melted) => list.map((T) => vapourPressure(matter[kind], T, melted));
// Heat of burning at constant volume and 298.15 K, J per kg of fuel, straight from the energies.
const heat = fires.map(({ fuel, o, w, c }) => (gases[fuel].M * u(gases[fuel], T0) + o * gases[O2].M * u(gases[O2], T0) - w * gases[2].M * u(gases[2], T0) - c * gases[3].M * u(gases[3], T0)) / gases[fuel].M);
// The same mixtures burned in a closed box that nothing leaves.
const flame = [H2, SPIRIT, METHANE].map((fuel, n) => {
  const { o } = fires.find((it) => it.fuel === fuel), mix = { [fuel]: gases[fuel].M, [O2]: o * gases[O2].M, [N2]: o * 79 / 21 * gases[N2].M };
  const all = Object.values(mix).reduce((a, b) => a + b); for (const k in mix) mix[k] /= all;
  const box = new JouleBox({ W: 6, H: 6, open: false, T0: 293.15 });
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) box.gas(box.at(x, y), mix, rich[n]);
  const was = box.total(); let steps = 0;
  for (; steps < 600; steps++) box.step(1 / 120);
  let T = 0, C = 0, left = 0; for (let i = 0; i < box.N; i++) if (!box.out[i]) { T += box.cap[i] * box.T[i]; C += box.cap[i]; left += box.g[fuel][i]; }
  return { T: T / C, left, drift: box.total() - was, kept: box.energyCount() };
});
console.log(JSON.stringify({ warm, heat, flame,
  water: p(WATER, water, true), ice: p(WATER, ice, false), nitrogen: p(NITROGEN, nitrogen, true), ethanol: p(ETHANOL, ethanol, true), triple: vapourPressure(matter[DRYICE], 216.592),
  latent: [latent(matter[WATER], 293.15), latent(matter[NITROGEN], 77.355), latent(matter[ETHANOL], 298.15)] }));
"""


def cp0(gas, T):
    """Ideal-gas heat capacity, J/(mol K)."""
    return CP.PropsSI("CP0MOLAR", "T", T, "P", 100, gas)


def warmth(gas, a, b, n=200):
    """Simpson's rule for the integral of cv0 from a to b, J/mol."""
    h = (b - a) / n
    f = [cp0(gas, a + h * i) - R for i in range(n + 1)]
    return h / 3 * (f[0] + f[-1] + 4 * sum(f[1:-1:2]) + 2 * sum(f[2:-1:2]))


def heating(fuel, o, w, c):
    """Heat of burning at constant volume to steam, J/mol of fuel."""
    dh = 1000 * (w * FORM["Water"] + c * FORM["CarbonDioxide"] - FORM[fuel])
    return -(dh - (w + c - 1 - o) * R * 298.15)


def flame(fuel, o, w, c, start):
    """Adiabatic flame temperature at constant volume in air, with no dissociation."""
    n2 = o * 79 / 21
    have = heating(fuel, o, w, c) + warmth(fuel, 298.15, start) + o * warmth("Oxygen", 298.15, start) + n2 * warmth("Nitrogen", 298.15, start)
    low, high = 1000, 6000
    while high - low > 0.01:
        T = (low + high) / 2
        if w * warmth("Water", 298.15, T) + c * warmth("CarbonDioxide", 298.15, T) + n2 * warmth("Nitrogen", 298.15, T) < have:
            low = T
        else:
            high = T
    return low


def close(name, got, want, limit, floor=0):
    off = abs(got - want) / max(abs(want), floor or 1e-300)
    if not off <= limit:
        raise SystemExit(f"{name}: {got:.6g} against {want:.6g}, {100 * off:.2f} % off, where {100 * limit:.2f} % is allowed")
    return off


def numbers():
    water, ice = [263.15 + 10 * n for n in range(1, 17)], [233.15, 253.15, 263.15, 273.15]
    nitrogen, ethanol = [65, 70, 77.355, 82, 88, 92], [280, 298.15, 320, 351.57, 380, 400]
    rich = [900, 900, 900]
    done = subprocess.run(["node", "--input-type=module", "-e", EVALUATE], cwd=ROOT, text=True, capture_output=True, check=True,
                          input=json.dumps(dict(grid=GRID, water=water, ice=ice, nitrogen=nitrogen, ethanol=ethanol, rich=rich)))
    js = json.loads(done.stdout)
    worst = {}

    limits = dict(zip(GASES, [0.011, 0.025, 0.014, 0.09, 0.013, 0.07, 0.05]))
    for gas, row in zip(GASES, js["warm"]):
        M = CP.PropsSI("M", gas)
        worst[f"warmth of {gas}"] = max(close(f"{gas}, u({T}) - u(300)", got, warmth(gas, 300, T) / M, limits[gas])
                                        for T, got in zip(GRID, row) if gas not in ("Ethanol", "Methane") or T <= 1500)

    worst["vapour over water, -10 to 150 °C"] = max(
        close(f"water at {T} K", got, CP.PropsSI("P", "T", T, "Q", 0, "Water"), 0.05) for T, got in zip(water, js["water"]) if T > 273.16)
    worst["vapour over ice, -40 to 0 °C"] = max(
        close(f"ice at {T} K", got, CP.HAProps_Aux("p_ws", T, 101325, 0)[0], 0.07) for T, got in zip(ice, js["ice"]))
    worst["vapour over liquid nitrogen, 65 to 92 K"] = max(
        close(f"nitrogen at {T} K", got, CP.PropsSI("P", "T", T, "Q", 0, "Nitrogen"), 0.12) for T, got in zip(nitrogen, js["nitrogen"]))
    worst["vapour over ethanol, 7 to 127 °C"] = max(
        close(f"ethanol at {T} K", got, CP.PropsSI("P", "T", T, "Q", 0, "Ethanol"), 0.12) for T, got in zip(ethanol, js["ethanol"]))
    worst["dry ice at the triple point"] = close("dry ice at 216.59 K", js["triple"], 517950, 0.12)

    boil = [CP.PropsSI("H", "T", T, "Q", 1, g) - CP.PropsSI("H", "T", T, "Q", 0, g) for g, T in (("Water", 293.15), ("Nitrogen", 77.355), ("Ethanol", 298.15))]
    worst["heats of boiling"] = max(close(f"heat of boiling {n}", a, b, 0.05) for n, (a, b) in enumerate(zip(js["latent"], boil)))

    fires = [("Hydrogen", 0.5, 1, 0), ("Ethanol", 3, 3, 2), ("Methane", 2, 2, 1)]
    for (fuel, *it), got in zip(fires, [js["heat"][0], js["heat"][1], js["heat"][3]]):
        worst[f"heat of burning {fuel}"] = close(f"heat of burning {fuel}", got, heating(fuel, *it) / CP.PropsSI("M", fuel), 1e-3)
    # 16.1 MJ/kg for dry wood and 0.54 MJ/kg to make gas of it, at constant pressure.
    worst["heat of burning wood gas"] = close("heat of burning wood gas", js["heat"][2], 16.1e6 + 0.54e6, 0.09)

    for (fuel, *it), T0, got in zip(fires, rich, js["flame"]):
        want = flame(fuel, *it, T0)
        if got["left"] > 1e-9:
            raise SystemExit(f"{fuel} did not burn out")
        print(f"  {fuel} with just enough air at {T0} K, burned at constant volume: {got['T']:.0f} K in the box, {want:.0f} K from CoolProp")
        worst[f"flame of {fuel}"] = close(f"flame of {fuel}", got["T"], want, 0.08)
    for name, off in worst.items():
        print(f"  {name}: within {100 * off:.2g} %")
    return len(worst)


def formulas():
    """The closed forms that one step uses, by calculus."""
    t, g, c1, c2, T1, T2, a, b, r, L, T, p, F, V, V0, g1, C = sp.symbols("t g c1 c2 T1 T2 a b r L T p F V V0 g1 C", positive=True)
    zero = {}
    c = c1 * c2 / (c1 + c2)
    q = c * (T1 - T2) * (1 - sp.exp(-g * t / c))
    zero["two squares share heat by Newton's law"] = sp.diff(q, t) - g * ((T1 - q / c1) - (T2 + q / c2))
    w = a * T + b * T**2 / 2
    zero["temperature from the energy"] = sp.simplify((2 * w / (a + sp.sqrt(a**2 + 2 * b * w))).subs(T, 7).subs({a: 3, b: 2}) - 7)
    # ln p = (u_c - T s_c - h_g + T s_g)/(r T) must obey Clausius and Clapeyron: d ln p/dT = L/(r T²).
    ec, ac, bc, zc, eg, ag, bg, zg = sp.symbols("ec ac bc zc eg ag bg zg", real=True)
    u, s = ec + ac * T + bc * T**2 / 2, zc + ac * sp.log(T) + bc * T
    h, sg = eg + (ag + r) * T + bg * T**2 / 2, zg + (ag + r) * sp.log(T) + bg * T
    zero["vapour pressure and heat of boiling"] = sp.diff((u - T * s - h + T * sg) / (r * T), T) - (h - u) / (r * T**2)
    # Work on a lid, with nothing but the gas giving it: T ∝ V^(-g1), dW = C g1 T dV/V.
    zero["work of a gas without heat"] = sp.integrate(C * g1 * T1 * V0**g1 * V ** (-g1 - 1), (V, V0, 2 * V0)) - C * T1 * (1 - 2 ** (-g1))
    # Gas that leaves a square bit by bit, each bit with (1 + g1) times its share of what is left: d ln U = (1 + g1) d ln m.
    left = (1 - F) ** (1 + g1)
    zero["energy left by gas that streams out"] = sp.diff(left, F) + (1 + g1) * left / (1 - F)
    e, x = sp.symbols("e x", real=True)
    zero["entropy of one phase"] = sp.diff(zc + ac * sp.log(T) + bc * T, T) - sp.diff(e + ac * T + bc * T**2 / 2, T) / T
    # Water into dry grounds, n dx/dt = (K/mu)(D/x + rho g), with x(0) = 0 (Green and Ampt 1911): the time to get to x.
    K, mu, n, D, rg, X = sp.symbols("K mu n D rg X", positive=True)
    when = n * mu / (K * rg) * (X - D / rg * sp.log(1 + rg * X / D))
    zero["how fast a wet front moves"] = sp.simplify(sp.diff(when, X) - n * mu / (K * (D / X + rg)))
    zero["and that it starts at the surface"] = when.subs(X, 0)
    # The soluble part s of a first, in water that takes at most M: ds/dt = -(s/tau)(1 - (a - s)/M).
    A, M, tau = sp.symbols("A M tau", positive=True)
    s = A * (1 - A / M) / (sp.exp((1 - A / M) * t / tau) - A / M)
    zero["how coffee dissolves"] = sp.simplify(sp.diff(s, t) + s / tau * (1 - (A - s) / M))
    zero["and that it starts with all of it"] = sp.simplify(s.subs(t, 0) - A)
    for name, it in zero.items():
        if sp.simplify(sp.expand(it)) != 0:
            raise SystemExit(f"{name}: {sp.simplify(it)} is left over")
    print(f"  {len(zero)} formulas agree: " + ", ".join(zero))
    return len(zero)


if __name__ == "__main__":
    print("Joule Box")
    n = numbers() + formulas()
    print(f"{n} checks passed")
