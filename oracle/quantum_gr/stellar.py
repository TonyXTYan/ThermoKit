"""Independent R7 checks of the cold gas and TOV surfaces.

Use the momentum integrals directly. The Rust solver advances squared radius
and mass/radius in enthalpy. Here radius is the independent variable and the
first zero of enthalpy is an event. The optional check requires SciPy and
NumPy as well as mpmath. All normalisations match docs/quantum-gr-models.md.
"""
from math import isclose, log1p, pi
from pathlib import Path
from mpmath import mp
import numpy as np
from scipy.integrate import solve_ivp
from scipy.special import roots_legendre

CASES = Path(__file__).with_name("stellar.csv")
NODES, WEIGHTS = roots_legendre(32)


def integrals(x):
    with mp.workdps(60):
        p = mp.mpf(str(x))
        e = mp.quad(lambda v: v**2 * mp.sqrt(1 + v**2), [0, p])
        pressure = mp.quad(lambda v: v**4 / (3 * mp.sqrt(1 + v**2)), [0, p])
        return float(e), float(pressure)


def eos(h):
    # Constant continuation outside the surface allows the event locator
    # to bracket h=0. No value beyond the event contributes to the profile.
    x = np.sqrt(np.expm1(2 * max(h, 0)))
    p = x * 0.5 * (1 + NODES)
    gamma = np.sqrt(1 + p*p)
    return x/2 * (WEIGHTS @ (p**2 * gamma)), x/6 * (WEIGHTS @ (p**4 / gamma))


def derivatives(r, state):
    mass, h = state
    e, pressure = eos(h)
    return 4*pi*r*r*e, -(mass + 4*pi*r**3*pressure)/(r*(r - 2*mass))


def surface_event(r, state):
    return state[1]


surface_event.terminal = True
surface_event.direction = -1


def integrate(x, tolerance):
    h = 0.5 * log1p(x*x)
    e, p = eos(h)
    r = 1e-8
    # Regular central series through O(r³) for mass and O(r²) for h.
    start = (4*pi*r**3*e/3, h - 2*pi*r*r*(p + e/3))
    solution = solve_ivp(derivatives, (r, 50), start, events=surface_event,
                         method="DOP853", rtol=tolerance, atol=tolerance*1e-3)
    if solution.status != 1 or abs(solution.y[1, -1]) > 1e-12:
        raise ArithmeticError(f"no surface for x = {x}")
    return solution.t[-1], solution.y[0, -1]


def main():
    count = 0
    for line in CASES.read_text().splitlines():
        calculation, x, a, b = line.split(",")
        x = float(x)
        expected = float(a), float(b)
        if calculation == "gas":
            values = integrals(x)
            other = eos(0.5*log1p(x*x))
            budget = 1e-12
        elif calculation == "surface":
            values = integrate(x, 2e-13)
            other = integrate(x, 1e-10)
            budget = 1e-8
        else:
            raise ValueError(calculation)
        for v, w, target in zip(values, other, expected, strict=True):
            if not isclose(v, w, rel_tol=budget) or not isclose(v, target, rel_tol=budget/10):
                raise AssertionError((line, values, other))
        count += 1
    if count != 7:
        raise ValueError("stellar case coverage changed")
    print(f"Stellar references: {count} independent momentum and radial checks")


if __name__ == "__main__":
    main()
