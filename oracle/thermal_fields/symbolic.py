"""Exact identities for equilibrium, relativistic transport and free fields.

Run with SymPy alone. There is no input table and no call to the numerical
models. Each zero must reduce exactly (a matrix counts as one check).
"""
from collections import Counter

import sympy as s

I, pi, exp = s.I, s.pi, s.exp
counts = Counter()


def positive(names):
    return s.symbols(names, positive=True)


def check(key, name, delta):
    for x in list(delta) if isinstance(delta, s.MatrixBase) else (delta,):
        r = s.simplify(x)
        if r != 0:
            r = s.simplify(r.rewrite(exp))
        if r != 0:
            raise AssertionError(f"{key} {name}: {r}")
    counts[key] += 1


def equilibrium():
    t, b, w, rate = positive("t beta w gamma")
    weight, phase = s.symbols("v z", nonzero=True)
    p, q, z, zc = s.symbols("p q z zbar", real=True)
    # The two orderings of arbitrary observables agree at opposite
    # boundaries when the complex-time phase acquires the Gibbs factor.
    A, B = (s.Matrix(2, 2, s.symbols(name+":4")) for name in ("a", "b"))
    rho = s.diag(1, weight)/(1+weight)
    def evolve(f):
        u = s.diag(1, f)
        return u*B*u.inv()
    check("E1", "KMS cyclicity", (rho*A*evolve(phase*weight)-rho*evolve(phase)*A).trace())
    check("E1", "group property", exp(I*w*(t+I*b))-exp(I*w*t)*exp(-w*b))
    f = (phase+weight/phase)/(1+weight)
    check("E1", "reflection", f.subs(phase, weight/phase)-f)
    tau = s.Symbol("tau", real=True)
    f = f.subs({phase: exp(I*w*t-w*tau), weight: exp(-w*b)})
    check("E1", "Cauchy–Riemann", s.diff(f, tau)-I*s.diff(f, t))

    up, down = rate*q, rate*(1-q)
    j = up*(1-p)-down*p
    check("E2", "stationary balance", j.subs(p, q))
    check("E2", "unique fixed point", s.solve(j, p)[0].subs(q, weight/(1+weight))
          - weight/(1+weight))
    check("E2", "rates", (up/down).subs(q, 1/(1+exp(b*w)))-exp(-b*w))
    entropy = -p*s.log(p)-(1-p)*s.log(1-p)
    check("E2", "entropy of system and bath",
          s.diff(entropy-b*w*p, p)*j - rate*(q-p)*(s.log(1-p)-s.log(p)-b*w))

    h = s.diag(0, w)
    initial = s.Matrix([[1-p, z], [zc, p]])
    raised = s.Matrix([[0, 0], [1, 0]])
    def dissipator(op):
        a = op.T*op
        return op*initial*op.T - (a*initial+initial*a)/2
    lindblad = -I*(h*initial-initial*h)+up*dissipator(raised)+down*dissipator(raised.T)
    check("E3", "generator", lindblad-s.Matrix(
        [[-j, (I*w-rate/2)*z], [(-I*w-rate/2)*zc, j]]))
    pt, coherence = q+(p-q)*exp(-rate*t), z*exp((I*w-rate/2)*t)
    check("E3", "population ODE", s.diff(pt, t)-lindblad[1, 1].subs(p, pt))
    check("E3", "coherence ODE", s.diff(coherence, t)-lindblad[0, 1].subs(z, coherence))
    r, a, c = s.symbols("r a c", positive=True)
    pop = q+(p-q)*r
    check("E3", "contact composition", pop.subs(p, pop.subs(r, a))-pop.subs(r, a*r))
    check("E3", "positivity certificate", pop*(1-pop)-r*c-r*(p*(1-p)-c)
          -(1-r)*(q*(1-q)+r*(p-q)**2))

    w0, eta = positive("w0 eta")
    nu = s.Symbol("nu", real=True)
    chi = 1/(w0**2-nu**2-I*eta*nu)
    im = s.im(chi)
    spectrum = 2*im/(1-exp(-b*nu))
    rev = spectrum.subs(nu, -nu)
    check("E4", "causal response", im - eta*nu/((w0**2-nu**2)**2+(eta*nu)**2))
    check("E4", "detailed balance", rev-exp(-b*nu)*spectrum)
    check("E4", "commutator", spectrum-rev-2*im)
    check("E4", "symmetrised noise", (spectrum+rev)/2-im*s.coth(b*nu/2))
    check("E4", "static limit", s.limit(spectrum, nu, 0)-2*eta/(b*w0**4))


def kinetics():
    m, k, r, y = positive("m k r y")
    px = s.Symbol("px", real=True)
    e = s.sqrt(m**2+px**2+k**2)
    # Rapidity y is encoded by exp(y). Composition becomes multiplication.
    def boost(x):
        return s.Matrix([[x+1/x, x-1/x], [x-1/x, x+1/x]])/2
    g = s.diag(1, -1)
    check("K1", "Lorentz metric", boost(r).T*g*boost(r)-g)
    mom = s.Matrix([e, px])
    new = boost(1/r)*mom
    check("K1", "mass shell", new[0]**2-new[1]**2-k**2-m**2)
    check("K1", "rest energy", boost(r/y)*new-boost(1/y)*mom)
    check("K1", "invariant measure", s.diff(new[1], px)*e-new[0])

    n, u, p = positive("n e P")
    U = boost(y)[:, 0]
    stress = boost(y)*s.diag(u, p)*boost(y).T
    check("K2", "current norm", (n*U).dot(g*(n*U))-n**2)
    check("K2", "perfect fluid", stress-(u+p)*U*U.T+p*g)
    check("K2", "comoving eigenvalue", stress*g*U-u*U)
    check("K2", "trace in 3+1", (stress*g).trace()-2*p-(u-3*p))
    check("K2", "quadratic invariant", ((stress*g)**2).trace()+2*p**2-u**2-3*p**2)

    a, b, c, d, w, t, f = positive("a b c d w t f")
    N = a+b+c+d
    flux = lambda x: w*((a-x)*(b-x)-(c+x)*(d+x))
    transfer = (a*b-c*d)*(1-exp(-w*N*t))/N
    check("K3", "affine collision term", flux(f)-flux(0)+w*N*f)
    check("K3", "exact trajectory", s.diff(transfer, t)-flux(transfer))
    check("K3", "positive endpoint", a-(a*b-c*d)/N-(a+c)*(a+d)/N)
    h = sum(x*s.log(x) for x in (a-f, b-f, c+f, d+f))
    check("K3", "Boltzmann H production", s.diff(h, f).subs(f, 0)+s.expand_log(s.log(a*b/(c*d))))
    shell = s.sqrt(m*m+k*k)
    beams = s.Matrix([[shell]*4, [k, -k, 0, 0], [0, 0, k, -k], [0]*4])
    check("K3", "four-momentum", beams*s.Matrix([-1, -1, 1, 1]))

    x, temp = positive("x T")
    mu = s.Symbol("mu", real=True)
    for sign in (-1, 1):
        log_z = -sign*s.log(1-sign*exp(-x))
        occ = 1/(exp(x)-sign)
        check("K4", "number", s.diff(log_z, x)+occ)
        check("K4", "number variance", s.diff(log_z, x, 2)-occ*(1+sign*occ))
        check("K4", "final state ratio", occ/(1+sign*occ)-exp(-x))
        check("K4", "entropy from grand potential",
              s.diff(temp*log_z.subs(x, (shell-mu)/temp), temp)
              -(log_z+x*occ).subs(x, (shell-mu)/temp))
        check("K4", "kinetic pressure by parts",
              (-k**3*temp*s.diff(log_z.subs(x, (shell-mu)/temp), k)/3
               -k**4*occ.subs(x, (shell-mu)/temp)/(3*shell)))


def fields():
    beta, w, t = positive("beta w tau")
    e = s.Symbol("xi", real=True)
    gb = s.cosh(w*(beta/2-t))/(2*w*s.sinh(w*beta/2))
    gf = -exp(-e*t)/(1+exp(-beta*e))
    check("F1", "reflection", gb.subs(t, beta-t)-gb)
    check("F1", "boson field equation", s.diff(gb, t, 2)-w*w*gb)
    check("F1", "derivative jump", s.diff(gb, t).subs(t, 0)-s.diff(gb, t).subs(t, beta)+1)
    check("F1", "fermion field equation", s.diff(gf, t)+e*gf)
    check("F1", "anticommutator", gf.subs(t, 0)+gf.subs(t, beta)+1)

    n = s.Symbol("n", integer=True)
    v = 2*pi*n/beta
    f = (2*n+1)*pi/beta
    check("F2", "periodic modes", exp(I*v*beta)-1)
    check("F2", "antiperiodic modes", exp(I*f*beta)+1)
    # Exact evaluation of the two finite integrals from the endpoints.
    def modes(rate, freq, parity):
        return (parity*exp(rate*beta)-1)/(rate+I*freq)
    nb = 1/(exp(w*beta)-1)
    check("F2", "boson transform",
          ((1+nb)*modes(-w, v, 1)+nb*modes(w, v, 1))/(2*w)-1/(w**2+v**2))
    check("F2", "fermion transform", -modes(-e, f, -1)/(1+exp(-beta*e))-1/(I*f-e))

    # Expand the Planck factor as a positive geometric series.
    x, temp, theta = positive("x T theta")
    j = s.Symbol("j", positive=True, integer=True)
    for power, target in [(2, 2*s.zeta(3)), (3, pi**4/15)]:
        mode = s.integrate(x**power*exp(-j*x), (x, 0, s.oo))
        check("F3", "Planck moment", s.summation(mode, (j, 1, s.oo))-target)
    u = pi**2*temp**4/15
    check("F3", "entropy", s.diff(u/3, temp)-4*u/(3*temp))
    check("F3", "heat capacity", s.diff(u, temp)-4*u/temp)
    check("F3", "aperture", s.integrate(s.cos(theta)*s.sin(theta)/2, (theta, 0, pi/2))-s.Rational(1, 4))

    a, z = positive("a z")
    length2 = (s.sinh(a*z)**2-(s.cosh(a*z)-1)**2)/a**2
    check("F4", "interval", length2-4*s.sinh(a*z/2)**2/a**2)
    corr = -(a/(4*pi*s.sinh(a*z/2)))**2
    check("F4", "imaginary period", corr.subs(z, z-2*pi*I/a)-corr)
    check("F4", "inertial limit", s.limit(corr, a, 0)+1/(4*pi**2*z**2))
    check("F4", "finite part", s.limit(corr+1/(4*pi**2*z**2), z, 0)-a**2/(48*pi**2))

def horizons():
    gap, a, rho, k, t, lam = positive("gap a rho k t lam")
    beta = 2*pi/a
    # In the middle of the analytic strip the Fourier integral gives
    # B(1+i x,1-i x). Apply the gamma recurrence and reflection formula.
    x = gap/a
    product = I*x*pi/s.sin(I*pi*x)
    up = lam**2*gap/(2*pi*(exp(beta*gap)-1))
    down = up.subs(gap, -gap)
    check("H1", "beta integral", lam**2*a*exp(-pi*x)*product/(4*pi**2)-up)
    check("H1", "spontaneous emission", down-up-lam**2*gap/(2*pi))
    check("H1", "detailed balance", up/down-exp(-beta*gap))
    check("H1", "stationary population", up/(up+down)-1/(exp(beta*gap)+1))
    check("H1", "zero gap", s.limit(up, gap, 0)-lam**2*a/(4*pi**2))
    check("H1", "zero acceleration", s.limit(up, a, 0)-0)

    coordinates = s.Matrix([rho*s.sinh(k*t), rho*s.cosh(k*t)])
    jac = coordinates.jacobian([t, rho])
    metric = s.diag(1, -1)
    lapse = k*rho
    check("H2", "pullback", jac.T*metric*jac-s.diag(lapse**2, -1))
    u = coordinates.diff(t)/lapse
    acc = u.diff(t)/lapse
    check("H2", "proper acceleration", acc.dot(metric*acc)+1/rho**2)
    check("H2", "temperature from boost clock",
          (up/down).subs(a, 1/rho)-exp(-gap*lapse*2*pi/k))

    m, r = positive("M r")
    f = 1-2*m/r
    surface = s.diff(f, r).subs(r, 2*m)/2
    temp = surface/(2*pi)
    # Proper radial distance is ρ + O(ρ³) in this local coordinate.
    radial = 2*m+rho**2/(8*m)
    ff = f.subs(r, radial)
    check("H3", "radial metric", s.limit(s.diff(radial, rho)**2/ff, rho, 0)-1)
    check("H3", "smooth thermal circle", s.limit(s.sqrt(ff)/(rho*temp), rho, 0)-2*pi)
    ratio = s.diff(f, r)/(4*pi*temp)
    check("H3", "acceleration vs local temperature", ratio-(2*m/r)**2)
    check("H3", "near-horizon agreement", s.limit(ratio, r, 2*m, dir="+")-1)

    dm = s.Symbol("dm", real=True)
    entropy = 4*pi*(2*m)**2/4
    check("H4", "first law", temp*s.diff(entropy, m)-1)
    check("H4", "negative heat capacity", 1/s.diff(temp, m)+8*pi*m*m)
    check("H4", "finite increment", entropy.subs(m, m+dm)-entropy-dm/temp-4*pi*dm**2)

    alpha, c = positive("alpha cutoff")
    initial = s.Symbol("initial", positive=True)
    horizon = (initial**3-3*alpha*t)**s.Rational(1, 3)
    final = (initial**3-c**3)/(3*alpha)
    check("H5", "evolution", horizon**2*s.diff(horizon, t)+alpha)
    check("H5", "cut-off", horizon.subs(t, final)-c)
    check("H5", "entropy loss",
          temp.subs(m, horizon)*s.diff(entropy.subs(m, horizon), t)+alpha/horizon**2)
    check("H5", "rationalised mass defect",
          (initial-m)*(initial**2+initial*m+m**2)-(initial**3-m**3))
    check("H5", "ideal photon coefficient", 16*pi*m**2*(pi**2*temp**4/60)-1/(15360*pi*m**2))


if __name__ == "__main__":
    for part in (equilibrium, kinetics, fields, horizons):
        part()
    expected = {f"{tag}{i+1}" for tag, n in zip("EKFH", (4, 4, 4, 5)) for i in range(n)}
    if set(counts) != expected or min(counts.values()) < 3:
        raise AssertionError(f"incomplete symbolic coverage {counts}")
    print(f"SymPy {s.__version__}: {sum(counts.values())} exact checks across {len(counts)} topics")
