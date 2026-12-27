"""Independent high-precision oracle for the seventeen headless field models.

Numbers are compared at the same binary64 inputs, including the distance to
the horizon and the offset from resonance. The calculations use mpmath with
at least 100 decimal digits. No Rust, shader, Wolfram or generated values are inputs.
"""
import argparse
from collections import Counter
import json
import math
from pathlib import Path

from mpmath import mp

ROOT = Path(__file__).resolve().parent
KEYS = [f"{tag}{i+1}" for tag, count in zip("EKFH", (4, 4, 4, 5)) for i in range(count)]


class DomainError(ValueError):
    """A model is undefined for these parameters."""


def require(condition):
    if not condition:
        raise DomainError("outside the model domain")


def parts(z):
    return z.real, z.imag


def kms(beta, gap, t, tau):
    require(beta > 0 and gap >= 0 and 0 <= tau <= beta)
    rho = mp.diag([1, mp.exp(-beta*gap)]) / (1 + mp.exp(-beta*gap))
    x = mp.matrix([[0, 1], [1, 0]])
    def trace(z):
        u = mp.diag([1, mp.exp(1j * gap * z)])
        ab = rho * x * u * x * mp.diag([1, mp.exp(-1j * gap * z)])
        return ab[0, 0]+ab[1, 1]
    result = [v for shift in (0, tau, beta) for v in parts(trace(t+1j*shift))]
    if tau*2 == beta:
        # Reflection symmetry makes the midpoint exactly real.
        if abs(result[3]) > mp.mpf("1e-75"):
            raise ArithmeticError("KMS midpoint lost reflection symmetry")
        result[3] = mp.zero
    return result


def balance(beta, gap, rate, p):
    require(beta > 0 and gap >= 0 and rate > 0 and 0 < p < 1)
    k = mp.exp(-beta*gap)
    down = rate/(1+k)
    up = down*k
    a, b = up*(1-p), down*p
    affinity = mp.log(a/b)
    return up/rate, up, down, a, b, a-b, affinity, (a-b)*affinity


def master(beta, gap, rate, t, p, x, y):
    require(beta > 0 and gap >= 0 and rate > 0 and t >= 0)
    # Allow the binary64 rounding of a pure-state input, including 0.3+0.4i.
    require(0 <= p <= 1 and mp.hypot(x, y) <= mp.sqrt(p*(1-p))*(1+mp.mpf(2)**-50))
    q = 1/(1+mp.exp(beta*gap))
    up, down = rate*q, rate*(1-q)
    # Exponentiate the Liouvillian on (ρ_gg,ρ_ee,Re ρ_ge,Im ρ_ge).
    generator = mp.matrix([[-up, down, 0, 0], [up, -down, 0, 0],
                           [0, 0, -rate/2, -gap], [0, 0, gap, -rate/2]])
    g, r, a, b = mp.expm(t * generator) * mp.matrix([1-p, p, x, y])
    state = mp.matrix([[g, a+1j*b], [a-1j*b, r]])
    distance = mp.fsum(abs(ev) for ev in mp.eighe(state-mp.diag([1-q, q]), eigvals_only=True))/2
    return r, a, b, gap*(r-p), mp.fsum(mp.eighe(state**2, eigvals_only=True)), distance, g*up-r*down


def response(beta, w0, gamma, w):
    require(beta > 0 and w0 > 0 and gamma > 0)
    chi = 1/(w0**2 - w**2 - 1j*gamma*w)
    if w == 0:
        sym = 2*gamma/(beta*w0**4)
    else:
        sym = chi.imag*mp.coth(beta*w/2)
    # Split the symmetric noise using detailed balance, avoiding subtraction.
    plus = sym*(2/(1+mp.exp(-beta*w)))
    minus = sym*(2/(1+mp.exp(beta*w)))
    return chi.real, chi.imag, plus, minus, sym, mp.log(minus/plus)


def boost(y):
    return mp.matrix([[mp.cosh(y), mp.sinh(y)], [mp.sinh(y), mp.cosh(y)]])


def distribution(m, x, pt, y, b, beta, mu):
    require(m >= 0 and pt >= 0 and (m or x or pt) and beta > 0 and mu <= m)
    def momentum(px):
        return mp.matrix([mp.sqrt(m*m+px*px+pt*pt), px])
    p = momentum(x)
    pp = boost(-b)*p
    rest = (boost(-y)*p)[0]
    jac = mp.diff(lambda px: (boost(-b)*momentum(px))[1], x)
    weight = mp.exp(beta*(mu-rest))
    return p[0], *pp, rest, (boost(b-y)*pp)[0], jac, mp.log(weight), weight


def stress(n, energy, pressure, y):
    require(n >= 0 and energy > 0 and 0 <= pressure <= energy)
    tensor = boost(y)*mp.diag([energy, pressure])*boost(y).T
    current = boost(y)*mp.matrix([n, 0])
    mixed = tensor*mp.diag([1, -1])
    trace = mixed[0, 0]+mixed[1, 1]-2*pressure
    if energy == 3*pressure:
        if abs(trace) > mp.mpf("1e-75")*energy:
            raise ArithmeticError("lost the radiation trace")
        trace = mp.zero
    square = mixed**2
    return (*current, tensor[0, 0], tensor[0, 1], tensor[1, 1], pressure, trace,
            square[0, 0]+square[1, 1]+2*pressure**2)


def collision(a, b, c, d, w, t, mass, k):
    require(min(a, b, c, d, w, k) > 0 and t >= 0 and mass >= 0)
    total = a+b+c+d
    def rhs(z):
        return w*((a-z)*(b-z)-(c+z)*(d+z))
    # The net flux is affine in transfer z. Integrate the augmented linear system.
    init = rhs(0)
    generator = mp.matrix([[mp.diff(rhs, 0), init], [0, 0]])
    transfer = mp.expm(t*generator)[0, 1]
    def entropy(z):
        return -mp.fsum(f*mp.log(f) for f in (a-z, b-z, c+z, d+z))
    return (a-transfer, b-transfer, c+transfer, d+transfer, init,
            init*mp.diff(entropy, 0), total*mp.hypot(mass, k), transfer)


def gas(m, p, t, mu, sign):
    require(m >= 0 and p >= 0 and (m or p) and t > 0 and sign in (1, -1))
    e = mp.hypot(m, p)
    require(sign == -1 or (mu <= m and mu < e))
    x = (e-mu)/t
    # Cumulants from the single-mode generating function.
    log_z = lambda z: -sign * mp.log1p(-sign*mp.exp(-z))
    # Differentiate the hole partition function in a filled Fermi sea.
    # Its variance and entropy are exactly those of the original mode.
    u = abs(x)
    minority = -mp.diff(log_z, u)
    f, b = (minority, mp.exp(u)*minority) if x >= 0 else (1-minority, minority)
    variance = mp.diff(log_z, u, 2)
    entropy = log_z(u)+u*minority
    density = f*p**2/(2*mp.pi**2)
    return e, f, b, variance, entropy, density, e*density, p**2*density/(3*e)


def propagator(beta, omega, xi, tau):
    require(beta > 0 and omega > 0 and 0 <= tau <= beta)
    gb = lambda s: mp.cosh(omega*(beta/2-s))/(2*omega*mp.sinh(omega*beta/2))
    gf = lambda s: -mp.exp(-xi*s)/(1+mp.exp(-beta*xi))
    return (gb(tau), mp.diff(gb, tau), gf(tau), mp.diff(gf, tau),
            1/mp.expm1(beta*omega), 1/(1+mp.exp(beta*xi)))


def matsubara(beta, omega, xi, n):
    require(beta > 0 and omega > 0 and mp.isint(n) and abs(n) < 2**52)
    u, v = 2*n*mp.pi/beta, (2*n+1)*mp.pi/beta
    # Antiderivative of each decaying/growing mode, evaluated at both endpoints.
    def transform(z, frequency, parity):
        return (parity*mp.exp(z*beta)-1)/(z+1j*frequency)
    nb = 1/mp.expm1(beta*omega)
    b = ((1+nb)*transform(-omega, u, 1)+nb*transform(omega, u, 1))/(2*omega)
    f = -transform(-xi, v, -1)/(1+mp.exp(-xi*beta))
    return u, v, b.real, f.real, f.imag


def photon(t, w):
    require(t > 0 and w >= 0)
    # Integrate the dimensionless continuum density for two polarisations.
    def moment(k):
        return mp.quad(lambda x: x**k/mp.expm1(x), [0, 1, mp.inf])/mp.pi**2
    n = moment(2)*t**3
    u = moment(3)*t**4
    dw = w*w/(mp.pi**2*mp.expm1(w/t)) if w else 0
    return n, u, u/3, 4*u/(3*t), 4*u/t, dw, w*dw, u/4


def vacuum(a, s):
    require(a >= 0 and s != 0)
    dt = mp.sinh(a*s)/a if a else s
    dx = (mp.cosh(a*s)-1)/a if a else 0
    interval = dt*dt-dx*dx
    w, w0 = -1/(4*mp.pi**2*interval), -1/(4*mp.pi**2*s*s)
    return dt, dx, interval, w, w0, w-w0


def detector(a, gap, coupling, t, p):
    require(a >= 0 and gap >= 0 and a+gap > 0 and coupling > 0 and t >= 0 and 0 <= p <= 1)
    # Shift the contour to the middle of the analytic strip. The transform
    # of 1/(4 cosh²(s/2)) there is B(1+ix,1-ix) at x = gap/a.
    def rate(d):
        if not a:
            return max(-d, 0)*coupling**2/(2*mp.pi)
        u = d/a
        return (coupling**2*a*mp.exp(-mp.pi*u)*mp.beta(1+1j*u, 1-1j*u).real/(4*mp.pi**2))
    up, down = rate(gap), rate(-gap)
    r = mp.expm(t*mp.matrix([[-up, down], [up, -down]]))*mp.matrix([1-p, p])
    return up, down, up+down, up/(up+down), r[1], gap*(r[1]-p), a/(2*mp.pi)


def rindler(rho, kappa, t, gap):
    require(rho > 0 and kappa > 0 and gap >= 0)
    worldline = lambda u: boost(kappa*u)*mp.matrix([0, rho])
    dt, dx = (mp.diff(lambda u: worldline(u)[i], t) for i in range(2))
    lapse = mp.sqrt(dt*dt-dx*dx)
    acc = kappa/lapse
    temp = acc/(2*mp.pi)
    return lapse, acc, temp, lapse*temp, *worldline(t), lapse*t, 1/(1+mp.exp(gap/temp))


def hawking(m, r, energy):
    require(m > 0 and r > 2*m and energy > 0)
    f = lambda x: 1-2*m/x
    kappa = mp.diff(f, 2*m)/2
    temp, lapse = kappa/(2*mp.pi), mp.sqrt(f(r))
    acc = mp.diff(f, r)/(2*lapse)
    local, e = temp/lapse, energy/lapse
    return kappa, temp, lapse, local, acc, acc/(2*mp.pi), e, 1/mp.expm1(e/local)


def area(m, change):
    require(m > 0 and m+change > 0)
    entropy = lambda x: mp.pi*(2*x)**2
    temp = lambda x: 1/mp.diff(entropy, x)
    return (4*entropy(m), entropy(m), temp(m), 1/mp.diff(temp, m),
            entropy(m+change), entropy(m+change)-entropy(m), change*mp.diff(entropy, m))


def evaporation(m, cutoff, alpha, fraction):
    require(m > cutoff > 0 and alpha > 0 and 0 <= fraction <= 1)
    lifetime = mp.quad(lambda x: x*x/alpha, [cutoff, m])
    t = lifetime*fraction
    rem = mp.root(m**3-3*alpha*t, 3)
    return (lifetime, t, rem, 1/(8*mp.pi*rem), alpha/rem**2,
            m-rem, 4*mp.pi*(rem**2-m**2), lifetime-t)


MODELS = dict(zip(KEYS, (kms, balance, master, response, distribution, stress, collision, gas,
                        propagator, matsubara, photon, vacuum, detector, rindler, hawking,
                        area, evaporation), strict=True))


def guard_digits(key, args):
    """Budget for cancellation in the independent matrix and integral formulas."""
    scale = max((abs(math.log10(abs(x))) for x in args if x), default=0)
    extra = (4 if key in {"K1", "K4", "F4"} else 2)*scale
    if key == "K1":
        # Boost, then boost again to the rest frame and subtract the mass.
        extra += 2*(abs(args[3])+abs(args[4]))/math.log(10)
    elif key == "K2":
        extra += 4*abs(args[3])/math.log(10)  # T^μν T_μν
    elif key == "F4":
        extra += abs(args[0]*args[1])/math.log(10)
    elif key == "H2":
        extra += 2*abs(args[1]*args[2])/math.log(10)
    elif key == "H5":
        extra = 6*scale
    elif key == "E3":
        extra += min(350, abs(args[2]*args[3])/math.log(10))
    return math.ceil(min(extra, 2000))


def evaluate(key, args, *, extra_digits=0):
    require(all(mp.isfinite(x) for x in args))
    with mp.workdps(100 + guard_digits(key, args) + extra_digits):
        return MODELS[key](*(mp.mpf(float(x)) for x in args))


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--write", action="store_true", help="replace the checked table")
    args = parser.parse_args()
    data = json.loads((ROOT/"cases.json").read_text(encoding="utf-8"))
    if data["version"] != 1 or list(data["models"]) != KEYS:
        raise ValueError("unexpected version or model order")
    output = {}
    counts = Counter()
    for key, model in data["models"].items():
        samples = output[key] = {}
        seen = set()
        for name, kind, *row in model["cases"]:
            if name in seen or kind not in {"ok", "f64", "invalid"} or len(row) != len(model["inputs"]):
                raise ValueError(f"{key} malformed row {name}")
            seen.add(name)
            counts[kind] += 1
            try:
                values = evaluate(key, row)
            except DomainError:
                if kind != "invalid":
                    raise
                continue
            if kind == "invalid" or len(values) != len(model["outputs"]) or not all(map(mp.isfinite, values)):
                raise ValueError(f"{key} unexpected result for {name}")
            samples[name] = [mp.nstr(v, 32) for v in values]
            higher = evaluate(key, row, extra_digits=40)
            if samples[name] != [mp.nstr(v, 32) for v in higher]:
                raise ArithmeticError(f"{key} {name} failed precision convergence")
    path = ROOT/"reference.json"
    lines = [f'    "{key}": {{\n' + ",\n".join(
        f'      "{name}": {json.dumps(values)}' for name, values in samples.items())+"\n    }"
        for key, samples in output.items()]
    text = '{\n  "version": 1,\n  "models": {\n' + ",\n".join(lines) + "\n  }\n}\n"
    if args.write:
        path.write_text(text, encoding="utf-8", newline="\n")
    elif text != path.read_text(encoding="utf-8"):
        raise ValueError("reference changed, inspect the differences before using --write")
    print(f"High-precision references: {counts['ok']+counts['f64']} valid, {counts['invalid']} invalid")


if __name__ == "__main__":
    main()
