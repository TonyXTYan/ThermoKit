"""Optional algebra checks for the lab models. Requires SymPy and Node.js."""
from collections import Counter
import json
from pathlib import Path
import subprocess

import sympy as s

counts = Counter()


def check(lab, claim, residual):
    result = s.simplify(residual)
    if result != 0:
        raise AssertionError(f"{lab} {claim} gave {result}")
    counts[lab] += 1


# All identities assume physical inputs and non-zero denominators.
T, V, n, R, a, b, d = s.symbols("T V n R a b d", positive=True)
rho = n/V
ideal = rho*R*T
vdw = ideal/(1-b*rho) - a*rho**2
virial = ideal*(1+(b-a/(R*T))*rho+b**2*rho**2)
for model, pressure, attraction in [("ideal", ideal, 0), ("vdw", vdw, a), ("virial", virial, a)]:
    energy = d*n*R*T/2 - attraction*n**2/V
    check("ideal-gas", model, T*pressure.diff(T)-pressure-energy.diff(V))
check("ideal-gas", "third virial", vdw.series(n, 0, 4).removeO()-virial)
for dim in [2, 3]:
    temp = T*V**(-s.Rational(2, dim))
    check("ideal-gas", f"{dim}D adiabat", (dim*n*R*temp/2).diff(V)+n*R*temp/V)

P, p, v = s.symbols("P p v", positive=True)
# Initial and final states (P,V) and (p,v). Sum the heat on both legs.
q_first = d*V*(p-P)/2+(d+2)*p*(v-V)/2
q_last = (d+2)*P*(v-V)/2+d*v*(p-P)/2
check("first-law", "route difference", q_first-q_last-(p-P)*(v-V))
H, C, ds = s.symbols("H C ds", positive=True)
check("carnot", "reversible efficiency", (H*ds-C*ds)/(H*ds)-(1-C/H))

# k is the isentropic temperature ratio across the compression stroke.
k, g, cutoff, Q, cv = s.symbols("k g cutoff Q cv", positive=True)
otto_exit = (k*T+Q/cv)/k
check("engines", "Otto heat rejected", cv*(otto_exit-T)-Q/k)
diesel_exit = k*T*cutoff * cutoff**(g-1)/k
diesel_in = g*cv*k*T*(cutoff-1)
check("engines", "Diesel rejection fraction",
      cv*(diesel_exit-T)/diesel_in - (cutoff**g-1)/(g*k*(cutoff-1)))

x = s.Symbol("x", real=True)
vol, u = (s.Function(key, positive=True)(x) for key in ("volume", "energy"))
factor = (vol/V)**(g-1)
check("four-stroke", "closed cylinder integrating factor",
      (u*factor).diff(x)-factor*(u.diff(x)+(g-1)*u*vol.diff(x)/vol))
check("four-stroke", "normalised burn", s.integrate(s.pi*s.sin(s.pi*x)/2, (x, 0, 1))-1)

r, length, vh, vc, recovery = s.symbols("r length vh vc recovery", positive=True)
pin = -r*s.cos(x)
wrist = pin-s.sqrt(length**2-r**2*s.sin(x)**2)
check("stirling", "rigid rod", (wrist-pin)**2+(r*s.sin(x))**2-length**2)
pressure = R/(vh/H+vc/C)
hot_mass = pressure*vh/(R*H)
check("stirling", "gamma mean temperature", C+(H-C)*hot_mass-pressure*(vh+vc)/R)
loss = (1-recovery)*cv*(H-C)
check("stirling", "ideal regenerator balance",
      (R*H*s.log(r)+loss)-(R*C*s.log(r)+loss)-R*(H-C)*s.log(r))

cp, M = s.symbols("cp M", positive=True)
outlet = k*T+Q/cp
check("brayton", "ideal compressor and turbine", cp*(outlet-outlet/k-(k*T-T))/Q-(1-1/k))
lam, carbon, hydrogen, nitrogen, oxygen = s.symbols("lambda C_atom H_atom N_atom O_atom", positive=True)
for c, h in [(1, 4), (0, 2)]:
    o2 = c+s.Rational(h, 4)
    ballast = s.Rational(376, 100)*lam*o2*2*nitrogen
    feed = c*carbon+h*hydrogen+lam*o2*2*oxygen+ballast
    products = c*(carbon+2*oxygen)+h*(2*hydrogen+oxygen)/2+(lam-1)*o2*2*oxygen+ballast
    check("combustion", f"C{c}H{h} atom balance", feed-products)
speed_sq = 1000*s.Rational(7, 5)*R*T*M**2
check("ramjet", "stagnation enthalpy in kJ/kg", 7*R/2*(T*(1+M**2/5)-T)-speed_sq/2000)
fuel, oxidant, f, gap = s.symbols("fuel oxidant f gap", positive=True)
for sf, so in [(0, f), (f, 0), (f, f)]:
    upper, lower = (1-sf)*fuel+so*oxidant, sf*fuel+(1-so)*oxidant
    check("staged-combustion", "two-branch mass", upper+lower-fuel-oxidant)
h1, h2, h3, h4 = s.symbols("h1:5")
check("rankine", "heat and shaft work", (h3-h2)-(h4-h1)-((h3-h4)-(h2-h1)))
check("refrigeration", "heating minus cooling COP with h4 = h3",
      ((h2-h3)-(h1-h4)).subs(h4, h3)/(h2-h1)-1)
cold, hot = T-(1-f)*gap, T+f*gap
check("vortex", "outlet balance", f*cold+(1-f)*hot-T)
check("vortex", "cooling slope", (cp*f*(T-cold)).diff(f)-cp*(1-2*f)*gap)

# Fail on a missing or renamed lab. The identities above are independent
# of JavaScript execution and do not certify its numerical implementation.
registry = subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {labs} from './labs/models.js'; console.log(JSON.stringify(labs.map(l=>l.name)))",
], cwd=Path(__file__).resolve().parents[1])
names = json.loads(registry)
if set(names) != counts.keys():
    raise AssertionError(f"Lab coverage mismatch {set(names) ^ counts.keys()}")
for name in names:
    print(f"{name:20} {counts[name]}")
print(f"{sum(counts.values())} identities across {len(names)} labs")
