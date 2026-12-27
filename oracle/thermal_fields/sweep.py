"""A reproducible SciPy sweep, separate from the high-precision anchors.

The rows here are regular, moderately scaled experiments. The fixed cases
also cover singular limits, cold tails and precision guards. Integrations
and matrix methods below receive only the inputs to the calculation.
"""
import math
import random

import numpy as np
from scipy.integrate import quad, solve_ivp
from scipy.linalg import expm
from scipy.special import expit

from .reference import KEYS

PI = math.pi


def ode(rhs, state, time):
    result = solve_ivp(rhs, [0, time], state, method="DOP853", rtol=5e-14, atol=1e-15)
    if not result.success:
        raise ArithmeticError(result.message)
    return result.y[:, -1]


def integral(f, a, b):
    value, error = quad(f, a, b, epsabs=2e-14, epsrel=1e-13, limit=300)
    if error > 1e-11*max(abs(value), 1):
        raise ArithmeticError((value, error))
    return value


def equilibrium(u):
    beta, gap, time = u(0.4, 1.8), u(0.2, 2), u(0.05, 2.3)
    tau = u(0.04, 0.96)*beta
    h = np.diag([0., gap])
    state = expm(-beta*h)
    state /= state.trace()
    flip = np.array([[0, 1], [1, 0]])
    def correlation(z):
        return np.trace(state @ flip @ expm(1j*h*z) @ flip @ expm(-1j*h*z))
    values = [correlation(time+1j*v) for v in (0, tau, beta)]
    yield [beta, gap, time, tau], [component for z in values for component in (z.real, z.imag)]

    rate, p = u(0.1, 2), u(0.1, 0.9)
    # Fix the birth and death rates from stationarity and total decay.
    up, down = np.linalg.solve([[state[0, 0], -state[1, 1]], [1, 1]], [0, rate])
    a, b = up*(1-p), down*p
    entropy = (a-b)*(math.log1p(-p)-math.log(p)-beta*gap)
    yield [beta, gap, rate, p], [state[1, 1], up, down, a, b, a-b, math.log(a/b), entropy]

    # Integrate the density matrix with two explicit jump operators.
    z = np.sqrt(p*(1-p))*u(0.1, 0.85)*np.exp(1j*u(-PI, PI))
    initial = np.array([[1-p, z], [z.conjugate(), p]])
    jumps = [np.array([[0, 0], [np.sqrt(up), 0]]), np.array([[0, np.sqrt(down)], [0, 0]])]
    def generator(_, flat):
        rho = flat.reshape(2, 2)
        dr = -1j*(h @ rho-rho @ h)
        for j in jumps:
            q = j.T @ j
            dr += j @ rho @ j.T - (q @ rho + rho @ q)/2
        return dr.ravel()
    final = ode(generator, initial.ravel(), time).reshape(2, 2)
    out = [final[1, 1], final[0, 1].real, final[0, 1].imag, np.trace(h @ (final-initial)),
           np.trace(final @ final), np.linalg.norm(final-state, ord="nuc")/2,
           generator(time, final).reshape(2, 2)[1, 1]]
    yield [beta, gap, rate, time, p, z.real, z.imag], list(np.real(out))

    # Fourier transform the underdamped retarded impulse response.
    w0, gamma, w = u(1.4, 2.1), u(1, 2), u(-2.5, 2.5)
    wd = math.sqrt(w0**2-(gamma/2)**2)
    def impulse(t):
        return math.exp(-gamma*t/2)*math.sin(wd*t)/wd
    re = integral(lambda t: impulse(t)*math.cos(w*t), 0, 90)
    im = integral(lambda t: impulse(t)*math.sin(w*t), 0, 90)
    sym = im/math.tanh(beta*w/2)
    yield [beta, w0, gamma, w], [re, im, sym+im, sym-im, sym, math.log((sym-im)/(sym+im))]


def boost(y):
    v = math.tanh(y)
    result = np.eye(4)
    result[:2, :2] = np.array([[1., v], [v, 1.]])/math.sqrt(1-v*v)
    return result


def kinetics(u, i):
    m, x, y, pt, b = u(0.1, 1.2), u(-1, 1), u(-0.9, 0.9), u(0.1, 1), u(-1, 1)
    beta, mu = u(0.25, 1.25), u(-0.8, 0.1)
    g = np.diag([1., -1., -1., -1.])
    def particle(px):
        return np.array([np.sqrt(m*m+px*px+pt*pt), px, pt, 0])
    fluid = boost(y)[:, 0]
    p = particle(x)
    pp = boost(-b) @ p
    rest = fluid @ g @ p
    jac = (boost(-b) @ particle(x+1e-20j))[1].imag / 1e-20
    log_weight = beta*(mu-rest)
    yield [m, x, pt, y, b, beta, mu], [p[0], pp[0], pp[1], rest, (boost(-b) @ fluid) @ g @ pp,
                                         jac, log_weight, np.exp(log_weight)]

    number, energy = u(0.2, 2), u(0.4, 4)
    pressure = energy*u(0.1, 0.8)
    tensor = boost(y) @ np.diag([energy, pressure, pressure, pressure]) @ boost(y).T
    current = boost(y) @ [number, 0, 0, 0]
    yield [number, energy, pressure, y], [*current[:2], tensor[0, 0], tensor[0, 1],
        tensor[1, 1], tensor[2, 2], np.trace(tensor @ g), np.trace(tensor @ g @ tensor @ g)]

    f = np.array([u(0.2, 1.5) for _ in range(4)])
    rate, t = u(0.15, 1.2), u(0.1, 2)
    def rhs(_, row):
        a, b, c, d = row[:4]
        return rate*(a*b-c*d)*np.array([-1, -1, 1, 1, 1])
    start = [*f, 0]
    df = rhs(0, start)
    result = ode(rhs, start, t)
    yield [*f, rate, t, m, pt], [*result[:4], df[4], -np.log(f) @ df[:4],
                                  f.sum()*math.hypot(m, pt), result[4]]

    temp = u(0.4, 1.5)
    sign = 1 if i % 2 else -1
    mu = m - temp*u(0.4, 1.4) if sign == 1 else m + temp*u(-1, 2)
    e = math.hypot(m, pt)
    # Normalise the grand-canonical number distribution itself. The
    # omitted geometric tail weighs less than exp(-0.4*256).
    counts = np.arange(256 if sign == 1 else 2)
    probs = np.exp((mu-e)/temp*counts)
    probs /= probs.sum()
    f = probs @ counts
    variance = probs @ (counts-f)**2
    positive = probs[probs > 0]
    density = pt**2*f/(2*PI**2)
    yield [m, pt, temp, mu, sign], [e, f, variance/f, variance, -np.log(positive) @ positive,
                                    density, e*density, pt**2*density/(3*e)]


def fields(u, i):
    beta, w, xi = u(0.65, 2), u(0.8, 2), u(-1.5, 1.5)
    tau = u(0.06, 0.94)*beta
    numbers = np.arange(100)
    weights = np.exp(-w*beta*numbers)
    nb = weights @ numbers / weights.sum()
    nf = expit(-beta*xi)
    def boson(t):
        return ((1+nb)*math.exp(-w*t)+nb*math.exp(w*t))/(2*w)
    def fermion(t):
        return -(1-nf)*math.exp(-xi*t)
    def derivative(f):
        return (f(tau+1e-20j).imag/1e-20)
    db = derivative(lambda t: ((1+nb)*np.exp(-w*t)+nb*np.exp(w*t))/(2*w))
    df = derivative(lambda t: -(1-nf)*np.exp(-xi*t))
    yield [beta, w, xi, tau], [boson(tau), db, fermion(tau), df, nb, nf]

    n = i % 11 - 5
    v, l = 2*PI*n/beta, PI*(2*n+1)/beta
    yield [beta, w, xi, n], [v, l, integral(lambda t: boson(t)*math.cos(v*t), 0, beta),
                             integral(lambda t: fermion(t)*math.cos(l*t), 0, beta),
                             integral(lambda t: fermion(t)*math.sin(l*t), 0, beta)]

    t = 1/beta
    def dn(x):
        return (x/PI)**2/math.expm1(x/t)
    number = integral(dn, 0, 65*t)
    energy = integral(lambda x: x*dn(x), 0, 65*t)
    entropy = integral(lambda x: (x/PI)**2*(-math.log1p(-math.exp(-x/t)))+x*dn(x)/t, 0, 65*t)
    yield [t, w], [number, energy, energy/3, entropy, 3*entropy, dn(w), w*dn(w), energy/4]

    a, lag = u(0.5, 1.25), (-1)**i*u(0.8, 2)
    # Integrate the proper velocity between two events.
    dt = integral(lambda x: math.cosh(a*x), 0, lag)
    dx = integral(lambda x: math.sinh(a*x), 0, lag)
    length2 = dt*dt-dx*dx
    corr = -1/(4*PI**2*length2)
    inertial = -1/(4*PI**2*lag*lag)
    yield [a, lag], [dt, dx, length2, corr, inertial, corr-inertial]

def horizons(u, i):
    a, coupling, t, p = u(0.2, 2), u(0.12, 0.8), u(0.2, 3), u(0.1, 0.95)
    gap = a*u(0.08, 0.9)
    # Integrate the shifted Wightman function at Im(a s) = -π. The poles
    # are outside this contour. The tails decrease at least as exp(-|s|).
    def rate(omega):
        x = omega/a
        kernel = integral(lambda s: math.cos(x*s)/(4*math.cosh(s/2)**2), -52, 52)
        return coupling**2*a*math.exp(-PI*x)*kernel/(4*PI**2)
    up, down = rate(gap), rate(-gap)
    dp = ode(lambda _, z: up*(1-p-z)-down*(p+z), [0.], t)[0]
    observed = gap/math.log(down/up)
    yield [a, gap, coupling, t, p], [up, down, up+down, up/(up+down), p+dp, gap*dp, observed]

    rho, k = 1/a, u(0.2, 1)
    # Rindler worldline. Recover the lapse from the Minkowski tangent.
    location = boost(k*t) @ [0., rho, 0., 0.]
    velocity = k*location[[1, 0]]
    lapse = math.sqrt(velocity[0]**2-velocity[1]**2)
    yield [rho, k, t, gap], [lapse, a, observed, observed*lapse, *location[:2], lapse*t, up/(up+down)]

    m = u(0.4, 2)
    r, einfty = u(2.3, 8)*m, u(0.02, 0.25)
    # Impose a regular Euclidean circle numerically. Cancel the leading
    # O(ρ²) finite-radius correction by extrapolation to the tip.
    def temperature(rho):
        distance = integral(lambda x: math.hypot(1, x/(4*m)), 0, rho)
        return rho/math.hypot(rho, 4*m)/(2*PI*distance)
    temp = (4*temperature(0.00025*m)-temperature(0.0005*m))/3
    lapse = math.sqrt(1-2*m/r)
    acceleration = ((1-2*m/(r+1e-20j))**0.5).imag/1e-20
    local = temp/lapse
    yield [m, r, einfty], [2*PI*temp, temp, lapse, local, acceleration, acceleration/(2*PI),
                           einfty/lapse, 1/math.expm1((einfty/lapse)/local)]

    change = u(-0.5, 1.2)*m
    area = lambda mass: 4*PI*(2*mass)**2
    ds = integral(lambda x: (x/m)/temp, m, m+change)
    yield [m, change], [area(m), area(m)/4, temp, -m/temp, area(m+change)/4, ds, change/temp]

    cutoff = m*u(0.3, 0.9)
    f, alpha = u(0.03, 0.92), u(0.01, 0.3)
    duration = integral(lambda x: x*x/alpha, cutoff, m)
    mt = ode(lambda _, mass: -alpha/mass**2, [m], f*duration)[0]
    remaining = integral(lambda x: x*x/alpha, cutoff, mt)
    yield [m, cutoff, alpha, f], [duration, f*duration, mt, temp*m/mt, alpha/mt**2,
                                  m-mt, (area(mt)-area(m))/4, remaining]


def run(count=48):
    u = random.Random(28017).uniform
    results = {key: ([], []) for key in KEYS}
    for i in range(count):
        experiments = [*equilibrium(u), *kinetics(u, i), *fields(u, i), *horizons(u, i)]
        for key, (row, values) in zip(KEYS, experiments, strict=True):
            inputs, expected = results[key]
            inputs.append(list(map(float, row)))
            expected.append(list(map(float, values)))
    for key, (rows, values) in results.items():
        yield key, rows, values
