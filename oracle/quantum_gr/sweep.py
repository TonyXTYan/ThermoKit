"""Independent SciPy calculations on a repeatable sweep of ordinary states.

See docs/quantum-gr-models.md for the units and row order. The high-precision
tables cover limiting cases separately. This module consumes neither those
tables nor results from any implementation under test.
"""

from math import exp, expm1, inf, log, pi, sqrt

import numpy as np
from scipy.constants import c, h, k
from scipy.integrate import quad_vec, solve_ivp
from scipy.linalg import expm, logm
from scipy.special import entr, expit, softmax


def _entries(rho):
    return rho[0, 0].real, rho[0, 1].real, rho[0, 1].imag


def _purity(rho):
    return np.trace(rho @ rho).real


def _entropy(rho):
    return entr(np.maximum(0, np.linalg.eigvalsh(rho))).sum()


def _gibbs(a, b, x, y):
    energy = np.array([[a, x+1j*y], [x-1j*y, b]])
    weights = expm(-energy)
    z = np.trace(weights).real
    rho = weights/z
    return (*_entries(rho), rho[1, 1].real, log(z), _purity(rho),
            _entropy(rho), np.trace(energy @ rho).real)


def _dephase(p, x, y, nx, ny, nz, q):
    rho = np.array([[p, x+1j*y], [x-1j*y, 1-p]])
    _, basis = np.linalg.eigh([[nz, nx-1j*ny], [nx+1j*ny, -nz]])
    minus, plus = (np.outer(v, v.conj()) for v in basis.T)
    out = minus @ rho @ minus + plus @ rho @ plus
    reference = q*plus + (1-q)*minus
    before, after = _entropy(rho), _entropy(out)
    relative = -before - np.trace(rho @ logm(reference)).real
    return before, _purity(rho), np.trace(plus @ rho).real, after, after-before, relative


def _marginals(*parts):
    psi = np.array(parts[::2]) + 1j*np.array(parts[1::2])
    psi /= np.linalg.norm(psi)
    joint = np.outer(psi, psi.conj()).reshape(2, 2, 2, 2)
    a = np.trace(joint, axis1=1, axis2=3)
    b = np.trace(joint, axis1=0, axis2=2)
    return *_entries(a), *_entries(b), _purity(a), _entropy(b)


def _channel(p, x, y, q, survival):
    # Rotate the one-excitation sector of system plus bath and discard the bath.
    rho = np.array([[1-p, x+1j*y], [x-1j*y, p]])
    joint = np.kron(rho, np.diag([1-q, q]))
    stay, jump = sqrt(survival), sqrt(1-survival)
    drive = np.eye(4)
    drive[1:3, 1:3] = [[stay, -jump], [jump, stay]]
    out = np.trace((drive @ joint @ drive.T).reshape(2, 2, 2, 2), axis1=1, axis2=3)
    excited = out[1, 1].real
    return excited, *_entries(out)[1:], _purity(out), _entropy(out), excited-p


def _work(a, b, flip):
    # Energy differences are work on the system, in units of k_B T.
    drive = np.array([[sqrt(1-flip), sqrt(flip)], [sqrt(flip), -sqrt(1-flip)]])
    paths = softmax([0, -a])[:, None] * drive.T**2
    work = np.array([[0, b], [-a, b-a]])
    mean = np.sum(paths*work)
    weighted = np.sum(paths*np.exp(-work))
    delta = log((1+exp(-a))/(1+exp(-b)))
    return *paths.ravel(), mean, delta, weighted, mean-delta


def _otto(gh, gc, th, tc, hot, cold):
    before, after = np.linalg.solve([[1, cold-1], [hot-1, 1]],
                                    [cold*expit(-gc/tc), hot*expit(-gh/th)])
    qh, qc = gh*(after-before), gc*(before-after)
    return before, after, qh, qc, qh+qc, -qh/th-qc/tc


def _erasure(p, error, theta):
    start, end = entr([p, 1-p]).sum(), entr([error, 1-error]).sum()
    return start, end, start-end, theta*(start-end)


def _integrate(integrand):
    moments, _, info = quad_vec(integrand, 0, inf, epsabs=1e-12, epsrel=1e-12,
                                full_output=True)
    if not info.success:
        raise ArithmeticError(info.message)
    return moments


def _juttner(z):
    # Set the momentum scale at a kinetic energy of one k_B T, then
    # integrate in rest-frame momentum over the entire positive half-line.
    scale = sqrt(1+2*z)/z

    def integrand(y):
        u = scale*y
        gamma = sqrt(1+u*u)
        x = z*u*u/(gamma+1)
        return y*y*exp(-x)*np.array([1, x, x*x, z*u*u/(3*gamma), u/gamma])

    moments = _integrate(integrand)
    mean, second, pressure, speed = moments[1:]/moments[0]
    return moments[0]*scale**3, mean, second-mean**2, pressure, speed


def _tolman(m, r1, r2, temp, g1, g2, q1, q2):
    t1, t2 = temp/sqrt(1-2*m/r1), temp/sqrt(1-2*m/r2)
    clausius = q1/t1 + q2/t2
    return (t1, t2, expit(-g1/t1), expit(-g2/t2), temp*clausius, clausius,
            -g1/t1, -g2/t2)


def _klein(m, r, temp, mu, energy):
    rate = sqrt(1-2*m/r)
    local = temp/rate
    x = (energy-mu/rate)/local
    return local, mu/rate, x, expit(-x), -np.logaddexp(0, x)


def _radiance(ratio, temp, nu):
    def spectrum(v, t):
        return 2*h*v**3/(c*c*expm1(h*v/(k*t)))

    # Evaluate Planck's law at the received wavelength directly, per µm.
    v, t = ratio*nu, ratio*temp
    wavelength = c/v
    per_um = 1e-6*2*h*c*c/(wavelength**5*expm1(h*c/(wavelength*k*t)))
    return v, t, spectrum(nu, temp), spectrum(v, t), per_um, ratio**4


def _photon_moments():
    # Integrate the number, energy and entropy per photon mode over x=hν/(kT).
    def integrand(x):
        denominator = -expm1(-x)
        n = exp(-x)/denominator
        return x*x*np.array([n, x*n, x*n-log(denominator)])

    return _integrate(integrand)


def _expansion(moments, ratio, temp, nu):
    t, v = temp/ratio, nu/ratio
    number, energy, entropy = 8*pi*(k*t/(h*c))**3 * moments
    return t, v, 1/expm1(h*v/(k*t)), ratio**-3, ratio**-4, number, k*t*energy, k*entropy


def _virial(count, theta, binding, radius):
    dof = 3*count
    kinetic, potential = dof*theta/2, -binding/radius
    return (kinetic, potential, kinetic+potential, 2*kinetic+potential,
            -potential/dof, potential/2, -dof/2, binding/(dof*theta))


def _star(compactness, fraction):
    # Integrate TOV inwards from the zero-pressure surface. The first
    # integral (1+p)N = N_surface supplies the local clock rate.
    def gradient(x, p):
        return -compactness*x*(1+p)*(1+3*p)/(2*(1-compactness*x*x))

    solution = solve_ivp(gradient, (1, 0), [0.], method="DOP853",
                         t_eval=[fraction, 0], rtol=1e-13, atol=1e-15)
    if not solution.success:
        raise ArithmeticError(solution.message)
    p, centre = solution.y[0]
    return (fraction**3, sqrt(1-compactness)/(1+p), p, gradient(fraction, p),
            centre, sqrt(1-compactness*fraction**2))


def run():
    """Yield (topic, input rows, expected rows) with 33 states per topic."""
    rng = np.random.default_rng(1964)
    uniform = rng.uniform

    def batch(key, sample, calculate):
        inputs = [list(map(float, sample())) for _ in range(33)]
        return key, inputs, [list(map(float, calculate(*row))) for row in inputs]

    def density():
        p = uniform(0.02, 0.98)
        coherence = sqrt(p*(1-p)*rng.random()) * np.exp(2j*pi*rng.random())
        return p, coherence.real, coherence.imag

    def radiation():
        ratio, temp, x = 10**uniform(-1, 1), 10**uniform(0, 4), 10**uniform(-3, 1.5)
        return ratio, temp, x*k*temp/h

    def gas():
        count, theta, r = rng.integers(1, 1000), 10**uniform(-2, 2), uniform(1, 10)
        binding = 3*count*theta*r*rng.choice([0.25, 0.75, 1.25, 2.])
        return count, theta, binding, r

    yield batch("Q1", lambda: uniform(-3, 3, 4), _gibbs)
    yield batch("Q2", lambda: [*density(), *rng.normal(size=3), uniform(0.01, 0.99)], _dephase)
    yield batch("Q3", lambda: rng.normal(size=8), _marginals)
    yield batch("Q4", lambda: [*density(), *rng.random(2)], _channel)
    yield batch("Q5", lambda: [*uniform(0, 10, 2), rng.random()], _work)
    yield batch("Q6", lambda: [*sorted(uniform(0.5, 5, 2), reverse=True),
                              *sorted(uniform(0.5, 5, 2), reverse=True),
                              *uniform(0.05, 1, 2)], _otto)
    yield batch("Q7", lambda: [rng.random(), uniform(0, 0.5), uniform(0.1, 4)], _erasure)
    yield batch("R1", lambda: [10**uniform(-3, 4)], _juttner)
    yield batch("R2", lambda: [1, *uniform(2.5, 25, 2), uniform(100, 500),
                              *uniform(0, 1000, 2), *uniform(-2, 2, 2)], _tolman)
    yield batch("R3", lambda: [1, uniform(2.5, 25), 300, uniform(-3000, 3000),
                              uniform(0, 3000)], _klein)
    yield batch("R4", radiation, _radiance)
    moments = _photon_moments()
    yield batch("R5", radiation, lambda *row: _expansion(moments, *row))
    yield batch("R6", gas, _virial)
    yield batch("R7", lambda: [uniform(0.02, 0.84), uniform(0.05, 0.95)], _star)
