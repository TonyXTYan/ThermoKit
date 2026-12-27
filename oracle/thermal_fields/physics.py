"""Spectral, kinetic and thermodynamic checks on binary64 batches.

Integrate the solver's outputs independently of the reference table and
pointwise SciPy sweep. Use c = ℏ = k_B = 1 throughout and G = 1 in H3–H5.
"""
from math import pi

import numpy as np
from scipy.integrate import quad_vec
from scipy.linalg import expm
from scipy.special import entr, kv, rel_entr, roots_legendre, sici, softmax, zeta

from .reference import KEYS

SELECTORS = {key: code for code, key in enumerate(KEYS, 15)}


class Checks:
    def __init__(self, solve):
        self.solve = solve
        self.rows = self.checks = 0
        self.seen = set()

    def batch(self, key, rows):
        rows = [list(map(float, row)) for row in rows]
        values = np.asarray(self.solve(SELECTORS[key], rows), dtype=float)
        if values.ndim != 2 or len(values) != len(rows) or not np.all(np.isfinite(values)):
            raise AssertionError(f"{key} incomplete or non-finite batch")
        self.seen.add(key)
        self.rows += len(rows)
        return values

    def one(self, key, *row):
        return self.batch(key, [row])[0]

    def close(self, name, actual, expected, atol=1e-13):
        np.testing.assert_allclose(actual, expected, rtol=2e-11, atol=atol,
                                   equal_nan=False, err_msg=name)
        self.checks += 1


def unit(order):
    """Gauss–Legendre nodes and weights on the unit interval."""
    x, weights = roots_legendre(order)
    return (x+1)/2, weights/2


def positive(order):
    """Map the unit rule to the positive half-line by p = x/(1-x)."""
    x, weights = unit(order)
    return x/(1-x), weights/(1-x)**2


def contact(c):
    x, w = unit(48)
    exchange = np.zeros((4, 4))
    exchange[1, 2] = exchange[2, 1] = 1
    for beta, gap, rate, t, p, z in [(1.7, .4, 2.7, .8, .23, .271-.24j),
                                     (2, 1.2, .6, 1.3, .61, -.28-.36j),
                                     (3, 0, .8, .2, .4, .25+.3j)]:
        # A partial swap of |01> and |10> with a thermal ancilla. The
        # survival amplitude of a single excitation is exp(-rate*t/2).
        h = np.diag([0., gap])
        bath = expm(-beta*h)
        bath /= bath.trace()
        initial = np.array([[1-p, z], [z.conjugate(), p]])
        angle = np.arccos(np.exp(-rate*t/2))
        u = np.kron(expm(-1j*t*h), np.eye(2)) @ expm(-1j*angle*exchange)
        joint = (u @ np.kron(initial, bath) @ u.conj().T).reshape(2, 2, 2, 2)
        rho = joint.trace(axis1=1, axis2=3)
        heat = np.trace(h @ (bath-joint.trace(axis1=0, axis2=2)))
        states = c.batch("E3", ((beta, gap, rate, s, p, z.real, z.imag) for s in np.r_[t*x, t]))
        c.close("E3 thermal partial swap", states[-1, :6],
                [rho[1, 1], rho[0, 1].real, rho[0, 1].imag, heat, np.trace(rho @ rho),
                 np.linalg.norm(rho-bath, ord="nuc")/2])

        # E2 describes populations only. Its integrated entropy production
        # equals the drop in classical relative entropy to the Gibbs state.
        rates = c.batch("E2", ((beta, gap, rate, r) for r in states[:, 0]))
        def divergence(r):
            return rel_entr([1-r, r], bath.diagonal()).sum()
        drop = divergence(p)-divergence(rho[1, 1].real)
        c.close("E2/E3 entropy balance", t*(w @ rates[:-1, 7]), drop)
        c.close("E2/E3 current", rates[:, 5], states[:, 6])
        if gap:
            # Project the two signed spectral lines on the upper KMS edge.
            phase = 2*pi*x
            data = c.batch("E1", ((beta, gap, v/gap, beta/2) for v in phase))
            lines = np.exp(1j*np.outer([-1, 1], phase)) @ (w*(data[:, 4]+1j*data[:, 5]))
            c.close("E1/E2 line strengths", lines, rates[0, 1:3]/rate)


def response(c):
    omega, w = positive(256)
    # Unit mass with weak, critical and strong damping.
    for beta, freq, damping in [(1.2, 1.31, .65), (.63, .9, 1.8), (.85, .5, 1.85)]:
        data = c.batch("E4", ((beta, freq, damping, v) for v in omega))
        loss = (data[:, 2]-data[:, 3])/2
        c.close("E4 first commutator moment", 2/pi*(w @ (omega*loss)), 1)
        c.close("E4 static Kramers–Kronig", 2/pi*(w @ (loss/omega)), 1/freq**2)
        # The principal value of 1/(ω²-v²) vanishes on the positive axis.
        # Subtract the numerator at the pole before applying quadrature.
        for v in (-.72*freq, 1.33*freq):
            re, im = c.one("E4", beta, freq, damping, v)[:2]
            integrand = (omega*loss-v*im)/(omega**2-v**2)
            c.close("E4 dispersive Kramers–Kronig", 2/pi*(w @ integrand), re)


def moving_gas(c):
    # One classical species. Integrate d³p/(2π)³ in lab spherical
    # coordinates, averaging the transverse components over the azimuth.
    radial, w = positive(128)
    cosine, v = roots_legendre(32)
    for mass, beta, mu, y in [(1.2, .82, .42, 1.1), (.71, 1.45, 0, -.75), (0, 1.2, -.1, .93)]:
        p = radial/beta
        px = np.outer(p, cosine).ravel()
        pt = np.outer(p, np.sqrt(1-cosine**2)).ravel()
        grid = ((mass, x, r, y, y, beta, mu) for x, r in zip(px, pt, strict=True))
        energy, rest, xp, _, _, jac, _, f = c.batch("K1", grid).T
        density = np.outer(w*p**2/beta, v).ravel()*f/(4*pi**2)

        def moments(d, e, x):
            return [d.sum(), d @ (x/e), d @ e, d @ x, d @ (x*x/e), d @ (pt**2/(2*e))]

        # Independent rest-frame moments from the radial Bessel integrals.
        b = beta*mass
        n = np.exp(beta*mu)/(pi**2*beta**3)
        if mass:
            n *= b*b*kv(2, b)/2
        pressure = n/beta
        u = 3*pressure + (mass*n*kv(1, b)/kv(2, b) if mass else 0)
        c.close("K1 comoving moments", moments(density*jac, rest, xp),
                [n, 0, u, 0, pressure, pressure])
        lab = moments(density, energy, px)
        t00, t0x, txx, tyy = lab[2:]
        trace = density @ (mass**2/energy)
        square = t00**2-2*t0x**2+txx**2+2*tyy**2
        c.close("K1/K2 moving moments", [*lab, trace, square], c.one("K2", n, u, pressure, y))


def collisions(c):
    x, w = unit(48)
    for f in ([1.3, .77, .6, .82], [.3, .9, .11, 3.8]):
        # The reported production rate refers to the start of a collision.
        # Restart at each node to integrate the rate along the trajectory.
        path = c.batch("K3", ((*f, .8, t, .71, 2) for t in np.r_[x, 1]))
        rates = c.batch("K3", ((*g, .8, 0, .71, 2) for g in path[:-1, :4]))
        c.close("K3 integrated H theorem", w @ rates[:, 5], entr(path[-1, :4]).sum()-entr(f).sum())
        c.close("K3 integrated transfer", w @ rates[:, 4], path[-1, 7])


def quantum_gas(c):
    k, w = positive(196)
    for m, temp, mu, sign in [(1.3, .75, .51, 1), (1.1, .85, 1.1, 1), (.82, .26, 2.1, -1),
                              (0, .55, -.1, -1), (0, .7, 0, 1), (0, 1.3, 0, 1)]:
        gas = c.batch("K4", ((m, p, temp, mu, sign) for p in k))
        n, u, pressure = w @ gas[:, 5:]
        entropy = w @ (k**2*gas[:, 4])/(2*pi**2)
        # Grand potential of the excited modes only, even at the Bose edge.
        x = (m-mu+k**2/(np.hypot(m, k)+m))/temp
        log_z = -np.log(-np.expm1(-x)) if sign == 1 else np.logaddexp(0, -x)
        c.close("K4 grand potential", pressure, temp*(w @ (k**2*log_z))/(2*pi**2))
        c.close("K4 Euler relation", temp*entropy, u+pressure-mu*n)
        if m == 0 and sign == 1:
            # Two photon polarisations. Heat capacity from energy fluctuations.
            spectrum = c.batch("F3", ((temp, p) for p in k))
            capacity = w @ (k**4*gas[:, 3])/(pi*temp)**2
            c.close("K4/F3 polarisations", spectrum[:, 5:7], 2*gas[:, 5:7])
            c.close("K4/F3 integrated gas", spectrum[0, :5],
                    [2*n, 2*u, 2*pressure, 2*entropy, capacity])


def matsubara(c):
    x, w = unit(96)
    cutoff = 64
    indices = np.arange(-9, cutoff)
    for beta, omega, xi in [(1.6, 1.2, -.74), (.7, 2.3, .82), (.91, 1.12, 0)]:
        tau = beta*x
        data = c.batch("F1", ((beta, omega, xi, t) for t in np.r_[0, tau]))
        # Equal-time traces of A A† and [H,A] A†. The oscillator ladder
        # ends at 63, with an error of order 64 exp(-63 βω) for βω > 1.
        def traces(op, levels):
            terms = np.abs(op)**2*softmax(-beta*levels)[:, None]
            return terms.sum(), ((levels[:, None]-levels)*terms).sum()
        ladder = np.diag(np.sqrt(np.arange(1, 64)), -1)
        boson = traces((ladder+ladder.T)/np.sqrt(2*omega), omega*np.arange(64))
        fermion = traces(np.array([[0, 1], [0, 0]]), np.array([0, xi]))
        c.close("F1 thermal operator traces", data[0, :4], [*boson, -fermion[0], -fermion[1]])

        modes = c.batch("F2", ((beta, omega, xi, n) for n in indices))
        for n, (v, f, b, re, im) in zip(indices, modes, strict=True):
            if n > 11:
                break
            transform = np.exp(1j*np.outer([v, f], tau))*data[1:, [0, 2]].T
            c.close(f"F1/F2 Fourier transform n={n}", beta*(transform @ w), [b, re+1j*im])
        # Inverse sums at τ=0. Pair positive and negative modes, restoring
        # the fermion half-jump. Sum the first three inverse powers of
        # frequency squared starting at n=N. The remainder is O(N⁻⁷).
        def tail(offset, energy):
            scale = beta/(2*pi)
            return sum(scale**(2*j+2)*(-energy**2)**j*zeta(2*j+2, cutoff+offset) for j in range(3))
        modes = modes[indices >= 0]
        b_sum = modes[0, 2]+2*(modes[1:, 2].sum()+tail(0, omega))
        f_sum = 2*(modes[:, 3].sum()-xi*tail(.5, xi))
        c.close("F1/F2 equal-time sums", [b_sum/beta, f_sum/beta-.5], data[0, [0, 2]])


def detector(c):
    x, w = unit(256)
    for a, gap, coupling in [(1.1, .48, .3), (2.8, 1.4, .07), (.95, 0, .2)]:
        rates = c.one("H1", a, gap, coupling, 2.3, .13)
        # Shift the full Fourier integrand below the inertial pole, staying
        # inside the strip. Form the interval as a product of null distances.
        for eps in (.15/a, 1.24/a):
            def integrand(s):
                z = s-1j*eps
                interval = -np.expm1(-a*z)*np.expm1(a*z)/a**2
                return -np.real(np.exp(-1j*z*np.array([gap, -gap]))/interval)/(2*pi**2)
            pair, error, info = quad_vec(integrand, 0, 60/a, epsabs=2e-13, epsrel=2e-13,
                                         full_output=True)
            if not info.success:
                raise ArithmeticError(f"H1 contour error estimate {error}. {info.message}")
            c.close("H1 regulated Fourier rates", rates[:2], coupling**2*pair, atol=5e-15)

        # The inertial vacuum cannot excite this detector. Integrate only
        # the smooth difference on the real axis, retaining the analytic
        # 1/s² tail. The accelerated term beyond L is O(exp(-aL)).
        limit = 48/a
        lag = limit*x
        correction = c.batch("F4", ((a, s) for s in lag))[:, 5]
        tail = np.cos(gap*limit)/limit-gap*(pi/2-sici(gap*limit)[0])
        excitation = 2*limit*(w @ (correction*np.cos(gap*lag)))+tail/(2*pi**2)
        c.close("F4/H1 vacuum subtraction", rates[0], coupling**2*excitation, atol=5e-15)
        # Rescale the boost clock while keeping the proper event fixed.
        dt, dx = c.one("F4", a, -.8/a)[:2]
        for clock in (.6, 1.2):
            event = c.one("H2", 1/a, clock, -.8/clock, gap)
            c.close("F4/H1/H2 local observer", event[[2, 4, 5, 6, 7]],
                    [rates[6], dt, dx+1/a, -.8/a, rates[3]])


def horizons(c):
    x, w = unit(48)
    ideal = 1/(15360*pi)
    for start, stop, alpha in [(51, 24, ideal), (120, 77, .031)]:
        # Integrate dM/T between static states using the temperature at infinity.
        masses = start+(stop-start)*x
        static = c.batch("H3", ((m, 5*m, .001) for m in masses))
        occupation = c.batch("K4", ((0, r[6], r[3], 0, 1) for r in static))[:, 1]
        c.close("K4/H3 local Bose factor", static[:, 7], occupation)
        law = c.one("H4", start, stop-start)
        change = law[5]
        c.close("H3/H4 first law", (stop-start)*(w @ (1/static[:, 1])), change)
        # Sixth-order centred difference of the Hawking temperature.
        step = .003*start
        nearby = start+step*np.array([-3, -2, -1, 1, 2, 3])
        temps = c.batch("H3", ((m, 5*m, .001) for m in nearby))[:, 1]
        slope = np.dot([-1, 9, -45, 45, -9, 1], temps)/(60*step)
        c.close("H3/H4 heat capacity", law[3], 1/slope)

        # Integrate luminosity and black-hole entropy loss over elapsed time.
        path = c.batch("H5", ((start, stop, alpha, f) for f in np.r_[x, 1]))
        end = path[-1]
        power, temp = path[:-1, 4], path[:-1, 3]
        c.close("H5 radiated energy", end[0]*(w @ power), end[5])
        c.close("H4/H5 entropy loss", -end[0]*(w @ (power/temp)), [change, end[6]])
        if alpha == ideal:
            area = c.batch("H4", ((m, 0) for m in path[:-1, 2]))[:, 0]
            flux = c.batch("F3", ((t, 0) for t in temp))[:, 7]
            c.close("F3/H4/H5 ideal photon luminosity", area*flux, power, atol=0)


def run(solve):
    """Return (checks, rows) for a solve(selector, rows) batch callable.

    Each scalar or array comparison counts once. Count every input row.
    """
    c = Checks(solve)
    for part in (contact, response, moving_gas, collisions, quantum_gas,
                 matsubara, detector, horizons):
        part(c)
    if missing := SELECTORS.keys() - c.seen:
        raise AssertionError(f"missing integrated checks for {sorted(missing)}")
    return c.checks, c.rows
