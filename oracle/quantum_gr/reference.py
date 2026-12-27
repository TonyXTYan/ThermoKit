"""High-precision, headless references for quantum and relativistic thermodynamics.

Read the decimal literals in cases.json exactly. No production code, registry
or reference output is imported. Run with --write only to replace the reviewed
30-significant-digit table. See docs/quantum-gr-models.md for dimensions.
"""

import argparse
from decimal import Decimal
import json
from pathlib import Path

from mpmath import mp
import sympy as s


DIRECTORY = Path(__file__).resolve().parent
CASES = DIRECTORY / "cases.json"
REFERENCE = DIRECTORY / "reference.json"


class DomainError(ValueError):
    """An input violates a stated physical or numerical domain."""


def require(condition):
    if not condition:
        raise DomainError("Outside the model's domain")


def real(x):
    """Convert only after exact expressions and their cancellations are formed."""
    if isinstance(x, s.Basic):
        return mp.mpf(str(x.evalf(mp.dps + 8, strict=True)))
    return mp.mpf(x)


def binary(p):
    if p == 0 or p == 1:
        return s.Integer(0)
    return -p * s.log(p) - (1 - p) * s.log(1 - p)


def density(p, x, y):
    require(0 <= p <= 1 and x*x + y*y <= p*(1 - p))
    return s.Matrix([[p, x + s.I*y], [x - s.I*y, 1 - p]])


def entropy(rho):
    # Characteristic polynomial of a trace-one qubit, including rank one.
    return binary((1 - s.sqrt(1 - 4*rho.det().expand())) / 2)


def elements(rho):
    return rho[0, 0].expand(), s.re(rho[0, 1]), s.im(rho[0, 1])


def gibbs(a, b, x, y):
    # Construct the two spectral projectors of βH before exponentiating.
    h = s.Matrix([[a, x + s.I*y], [x - s.I*y, b]])
    gap = s.sqrt(h.trace()**2 - 4*h.det())
    if gap == 0:
        return s.S.Half, 0, 0, s.S.Half, s.log(2) - a, s.S.Half, s.log(2), a
    low = (a + b - gap)/2
    projector = ((low + gap)*s.eye(2) - h) / gap
    u, v, w = map(real, elements(projector))
    # Evaluate the small population directly, even far below binary64 range.
    r = mp.exp(-real(gap))
    excited = r/(1 + r)
    contrast = (1 - r)/(1 + r)
    z = mp.log1p(r)
    return (u*contrast + excited, v*contrast, w*contrast,
            real(projector[1, 1])*contrast + excited, z - real(low),
            (1 + r*r)/(1 + r)**2, z + excited*real(gap), real(low) + excited*real(gap))


def dephase(p, x, y, nx, ny, nz, q):
    rho = density(p, x, y)
    n = s.sqrt(nx*nx + ny*ny + nz*nz)
    require(n > 0 and 0 < q < 1)
    spin = s.Matrix([[nz, nx - s.I*ny], [nx + s.I*ny, -nz]])/n
    projector = (s.eye(2) + spin)/2
    plus = (projector*rho).trace().expand()
    before = entropy(rho)
    after = binary(plus)
    delta = after - before
    # Log of the reference state via its two orthogonal projectors.
    log_sigma = s.log(q)*projector + s.log(1 - q)*(s.eye(2) - projector)
    relative = -before - (rho*log_sigma).trace().expand()
    return before, (rho*rho).trace().expand(), plus, after, s.expand_log(delta), s.expand_log(relative)


def marginals(*parts):
    require(len(parts) == 8)
    ket = s.Matrix([x + s.I*y for x, y in zip(parts[::2], parts[1::2])])
    norm2 = ket.dot(ket, hermitian=True).expand()
    require(norm2 > 0)
    pair = ket*ket.H / norm2
    # Explicit partial traces of the 4 by 4 projector, in A-major order.
    a = s.Matrix(2, 2, lambda i, j: pair[2*i, 2*j] + pair[2*i+1, 2*j+1])
    b = s.Matrix(2, 2, lambda i, j: pair[i, j] + pair[i+2, j+2])
    return *elements(a), *elements(b), (a*a).trace().expand(), entropy(a)


def contact(p, x, y, q, survival):
    # Here p is the lower-right entry. Sum Kraus branches before taking moments.
    rho = density(1 - p, x, y)
    require(0 <= q <= 1 and 0 <= survival <= 1)
    keep, jump = s.sqrt(survival), s.sqrt(1 - survival)
    kraus = [s.sqrt(1 - q)*s.diag(1, keep),
             s.sqrt(1 - q)*s.Matrix([[0, jump], [0, 0]]),
             s.sqrt(q)*s.diag(keep, 1),
             s.sqrt(q)*s.Matrix([[0, 0], [jump, 0]])]
    result = sum((k*rho*k.H for k in kraus), s.zeros(2)).expand()
    excited = result[1, 1]
    return excited, *elements(result)[1:], (result*result).trace().expand(), entropy(result), excited - p


def work(a, b, flip):
    require(a >= 0 and b >= 0 and 0 <= flip <= 1)
    # Enumerate all forward paths in measurement order, including zero weights.
    a, b, flip = map(real, (a, b, flip))
    z = 1 + mp.exp(-a)
    paths = [((flip if i != j else 1 - flip)*mp.exp(-i*a)/z, j*b - i*a)
             for i in (0, 1) for j in (0, 1)]
    mean = mp.fsum(prob*w for prob, w in paths)
    delta = mp.log1p(mp.exp(-a)) - mp.log1p(mp.exp(-b))
    average = mp.fsum(prob*mp.exp(-w) for prob, w in paths)
    return *(prob for prob, _ in paths), mean, delta, average, mean - delta


def otto(h, c, th, tc, a, b):
    require(h >= c > 0 and th >= tc > 0 and 0 <= a <= 1 and 0 <= b <= 1 and a + b > 0)
    # Solve the hot and cold contact equations simultaneously for a periodic orbit.
    rhs = s.Matrix([b/(1 + s.exp(c/tc)), a/(1 + s.exp(h/th))])
    before, after = s.Matrix([[1, b-1], [a-1, 1]]).inv() * rhs
    swing = (after - before).expand()
    qh, qc = h*swing, -c*swing
    return before, after, qh, qc, qh + qc, -qh/th - qc/tc


def erasure(initial, error, theta):
    require(0 <= initial <= 1 and 0 <= error <= s.S.Half and theta > 0)
    before, after = binary(initial), binary(error)
    return before, after, before - after, theta*(before - after)


def juttner(z):
    require(s.Rational(1, 1000) <= z <= 10000)
    z = real(z)
    # For d³p in the rest frame, Z = exp(z) K₂(z) / z. Derivatives
    # of log Z give the centred moments. Integrating u³/γ against the
    # Boltzmann weight after substituting γ gives the speed numerator.
    k2 = mp.besselk(2, z)
    z0 = mp.exp(z)*k2/z
    r = mp.besselk(1, z)/k2
    kinetic = 3 + z*(r - 1)
    capacity = 3 + z*z*(1 - r*r) - 3*z*r
    speed = 2*(1 + z)/(z**3*z0)

    # Evaluate pressure independently by quadrature. Put y² = z(γ−1)
    # to keep a Gaussian tail at both low and high temperatures.
    def integrand(y):
        return y**4 * (2*z + y*y)**mp.mpf("1.5") * mp.exp(-y*y)

    pressure = 2*mp.quad(integrand, [0, 1, 5, mp.inf])/(3*z**3*z0)
    return z0, kinetic, capacity, pressure, speed


def clock(m, r):
    require(m >= 0 and r > 2*m)
    return s.sqrt((r - 2*m)/r)


def tolman(m, r1, r2, temperature, gap1, gap2, heat1, heat2):
    require(temperature > 0 and min(gap1, gap2) >= 0)
    t1, t2 = temperature/clock(m, r1), temperature/clock(m, r2)
    x1, x2 = gap1/t1, gap2/t2
    clausius = heat1/t1 + heat2/t2
    return (t1, t2, 1/(1 + s.exp(x1)), 1/(1 + s.exp(x2)),
            temperature*clausius, clausius, -x1, -x2)


def klein(m, radius, temperature, mu, energy):
    require(temperature > 0 and energy >= 0)
    n = clock(m, radius)
    x = (n*energy - mu)/temperature
    log_prob = -mp.log1p(mp.exp(real(x)))
    return temperature/n, mu/n, x, mp.exp(log_prob), log_prob


# Exact SI constants, h in J s, k_B in J/K and c in m/s.
H, KB, C = s.Rational("6.62607015e-34"), s.Rational("1.380649e-23"), s.Integer(299792458)


def radiation(g, t, nu):
    require(min(g, t, nu) > 0)
    # Planck radiance computed independently per Hz and per micrometre.
    def per_hz(temp, freq):
        return 2*H*freq**3/C**2 / (s.exp(H*freq/(KB*temp)) - 1)

    wavelength = C/(g*nu)
    exponent = H*C/(KB*wavelength*g*t)
    per_um = 2*H*C**2/(10**6 * wavelength**5 * (s.exp(exponent) - 1))
    return g*nu, g*t, per_hz(t, nu), per_hz(g*t, g*nu), per_um, g**4


def expansion(a, t, nu):
    require(min(a, t, nu) > 0)
    # The Planck integrals are Γ(k+1)ζ(k+1) for frequency powers k = 2,3.
    theta = KB*t/a
    prefactor = 8*s.pi*(theta/(H*C))**3
    number = prefactor*s.gamma(3)*s.zeta(3)
    energy = prefactor*theta*s.gamma(4)*s.zeta(4)
    return (t/a, nu/a, 1/(s.exp(H*nu/(KB*t)) - 1), a**-3, a**-4,
            number, energy, 4*energy/(3*(t/a)))


def virial(count, theta, binding, radius):
    require(min(count, theta, binding, radius) > 0)
    dof = 3*count/2
    k, u = dof*theta, -binding/radius
    return k, u, k + u, 2*k + u, -u/(2*dof), u/2, -dof, binding/(2*k)


def star(compactness, x):
    # The binary64 interface rejects a value that rounds onto its pole.
    # Keep the full decimal compactness for every subsequent calculation.
    require(0 < float(compactness) < 8/9 and 0 <= x <= 1)
    edge = s.sqrt(1 - compactness)
    radial = s.sqrt(1 - compactness*x*x)
    p = (radial - edge)/(3*edge - radial)
    centre = (1 - edge)/(3*edge - 1)
    # Dimensionless TOV right-hand side, regular at the centre.
    gradient = -compactness*x*(1 + p)*(1 + 3*p)/(2*radial**2)
    return x**3, (3*edge - radial)/2, p, gradient, centre, radial


MODELS = dict(Q1=gibbs, Q2=dephase, Q3=marginals, Q4=contact, Q5=work, Q6=otto,
              Q7=erasure, R1=juttner, R2=tolman, R3=klein, R4=radiation,
              R5=expansion, R6=virial, R7=star)


def evaluate(key, values, digits):
    """Calculate from inputs only. Small nonzero quantities are retained."""
    with mp.workdps(digits):
        args = [s.Rational(str(x)) for x in values]
        result = [real(v) for v in MODELS[key](*args)]
        if not all(mp.isfinite(v) for v in result):
            raise ArithmeticError(f"Non-finite result for {key}")
        return [mp.nstr(v, 30, strip_zeros=False) for v in result]


def generate():
    cases = json.loads(CASES.read_text(encoding="utf-8"), parse_float=Decimal)
    if cases["version"] != 1 or cases["models"].keys() != MODELS.keys():
        raise ValueError("Unexpected calculation set")
    outputs = {}
    rejected = 0
    for key, model in cases["models"].items():
        table, seen = {}, set()
        for name, status, *values in model["cases"]:
            if name in seen or len(values) != len(model["inputs"]) or status not in {"ok", "f64", "invalid"}:
                raise ValueError(f"Invalid test case {key} {name}")
            seen.add(name)
            try:
                low = evaluate(key, values, 60)
                high = evaluate(key, values, 120)
            except DomainError:
                if status != "invalid":
                    raise
                rejected += 1
                continue
            if status == "invalid":
                raise ValueError(f"Unexpected acceptance of {key} {name}")
            if low != high or len(high) != len(model["outputs"]):
                raise ArithmeticError(f"Unstable or incomplete {key} {name}: {low} vs {high}")
            table[name] = high
        if not table:
            raise ValueError(f"No positive cases for {key}")
        outputs[key] = table
    return {"version": 1, "models": outputs}, rejected


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--write", action="store_true", help="write the reviewed reference values")
    args = parser.parse_args()
    expected, rejected = generate()
    if args.write:
        REFERENCE.write_text(json.dumps(expected, indent=2) + "\n", encoding="utf-8", newline="\n")
    elif json.loads(REFERENCE.read_text(encoding="utf-8")) != expected:
        raise SystemExit("reference.json disagrees with the independently calculated values")
    count = sum(map(len, expected["models"].values()))
    print(f"{len(MODELS)} models, {count} references agree to 30 significant digits "
          f"at 60 and 120 dps, {rejected} rejected inputs")


if __name__ == "__main__":
    main()
