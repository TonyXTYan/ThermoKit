"""Independent symbolic checks of the quantum and relativistic contracts.

Each scalar identity or whole matrix identity counts once. No numerical
fixtures are read. A residual left unevaluated is a failure.
"""

from collections import Counter

import sympy as s


def check(key, identity, residual):
    entries = list(residual) if isinstance(residual, s.MatrixBase) else [residual]
    for entry in entries:
        result = s.simplify(entry)
        if result != 0:
            raise AssertionError(f"{key} {identity}: {result}")
    counts[key] += 1


def quantum_states():
    # H = m I + r n·σ with a real nonzero direction and r > 0.
    x, y, z, m = s.symbols("x y z m", real=True)
    r, beta = s.symbols("r beta", positive=True)
    eye = s.eye(2)
    length = s.sqrt(x*x + y*y + z*z)
    spin = s.Matrix([[z, x - s.I*y], [x + s.I*y, -z]]) / length
    check("Q1", "Pauli involution", spin*spin - eye)
    H = m*eye + r*spin
    Z = s.exp(-beta*(m-r)) + s.exp(-beta*(m+r))
    contrast = (s.exp(2*beta*r) - 1)/(s.exp(2*beta*r) + 1)
    G = (eye - contrast*spin)/2
    check("Q1", "unit trace", G.trace() - 1)
    check("Q1", "stationarity", H*G - G*H)
    check("Q1", "purity", (G*G).trace() - (1 + contrast**2)/2)
    check("Q1", "mean energy", (H*G).trace() + s.diff(s.log(Z), beta))
    check("Q1", "energy shift", s.diff(s.log(Z), m) + beta)
    check("Q1", "degenerate Gibbs state", G.subs(r, 0) - eye/2)

    p, u, v = s.symbols("p u v", real=True)
    rho = s.Matrix([[p, u+s.I*v], [u-s.I*v, 1-p]])
    P = (eye + spin)/2
    Q = eye - P
    plus = (P*rho).trace()
    post = P*rho*P + Q*rho*Q
    check("Q2", "projector", P*P - P)
    check("Q2", "Born probability", plus - (1 + (2*u*x - 2*v*y + (2*p-1)*z)/length)/2)
    check("Q2", "pinching", post - (rho + spin*rho*spin)/2)
    check("Q2", "purity of the measurement record", (post*post).trace() - plus**2 - (1-plus)**2)
    check("Q2", "mean energy preserved", (H*(post-rho)).trace())
    q = s.Symbol("q", positive=True)
    # With 0 < q < 1 the reference logarithm is finite on both eigenspaces.
    log_ref = s.log(q)*P + s.log(1-q)*Q
    check("Q2", "cross entropy", (rho*log_ref).trace() - plus*s.log(q) - (1-plus)*s.log(1-q))

    # Arbitrary complex pure amplitudes. Reduced matrices are shown before
    # dividing by the common squared norm. A transpose is essential on B.
    a, b, c, d = s.symbols("a b c d", complex=True)
    A = s.Matrix([[a, b], [c, d]])
    left, right = A*A.H, A.T*A.conjugate()
    check("Q3", "equal traces", left.trace() - right.trace())
    check("Q3", "same Schmidt spectrum", left.det() - right.det())
    check("Q3", "reduced purity", (left*left).trace() - left.trace()**2 + 2*right.det())
    check("Q3", "orientation of B", right[0, 1] - a*s.conjugate(b) - c*s.conjugate(d))
    weights = s.diag(s.sqrt(3)/2, s.Rational(1, 2))
    check("Q3", "thermal marginal", weights*weights.H - s.diag(s.Rational(3, 4), s.Rational(1, 4)))


def quantum_processes():
    # For t,q in [0,1] the Kraus matrices are real.
    t, q, p, u, v = s.symbols("t q p u v", real=True)
    rho = s.Matrix([[1-p, u+s.I*v], [u-s.I*v, p]])
    keep, jump = s.sqrt(t), s.sqrt(1-t)
    ops = [s.sqrt(1-q)*s.diag(1, keep), s.sqrt(1-q)*s.Matrix([[0, jump], [0, 0]]),
           s.sqrt(q)*s.diag(keep, 1), s.sqrt(q)*s.Matrix([[0, 0], [jump, 0]])]
    out = sum((k*rho*k.T for k in ops), s.zeros(2))
    check("Q4", "Kraus completeness", sum((k.T*k for k in ops), s.zeros(2)) - s.eye(2))
    check("Q4", "trace", out.trace() - 1)
    check("Q4", "excited population", out[1, 1] - q - t*(p-q))
    check("Q4", "coherence", out[0, 1] - keep*(u+s.I*v))
    check("Q4", "Gibbs fixed point", out.subs({p: q, u: 0, v: 0}) - s.diag(1-q, q))
    check("Q4", "no relaxation at unit retention", out.subs(t, 1) - rho)

    # Positive unnormalised Boltzmann weights. Verify Crooks and Jarzynski
    # for a qubit rotation and a three-cycle that differs from its inverse.
    x, y, w, z = s.symbols("x y w z", positive=True)
    for label, X, Y, U in [
        ("rotation", [1, x], [1, y], s.Matrix([[keep, -jump], [jump, keep]])),
        ("cycle", [1, x, w], [1, y, z], s.Matrix([[0, 0, 1], [1, 0, 0], [0, 1, 0]])),
    ]:
        check("Q5", label + " unitarity", U.T*U - s.eye(len(X)))
        # Rows are initial measurement outcomes. Reverse rows have final energies.
        born = U.applyfunc(lambda b: b**2)
        forward = s.diag(*X)*born.T/sum(X)
        reverse = s.diag(*Y)*born/sum(Y)
        tilted = s.Matrix(len(X), len(Y), lambda i, j: forward[i, j]*Y[j]/X[i])
        check("Q5", label + " normalisation", sum(forward) - 1)
        check("Q5", label + " Crooks on all paths", tilted - reverse.T*sum(Y)/sum(X))
        check("Q5", label + " Jarzynski", sum(tilted) - sum(Y)/sum(X))

    # Reset fractions a,b in [0,1], with at least one nonzero.
    a, b, h, c, th, tc = s.symbols("a b h c th tc", positive=True)
    qh, qc = s.symbols("q_h q_c", real=True)
    p0 = (b*qc + (1-b)*a*qh)/(1 - (1-a)*(1-b))
    p1 = p0 + a*(qh-p0)
    check("Q6", "periodic orbit", p1 + b*(qc-p1) - p0)
    check("Q6", "partial contacts", p1-p0 - a*b*(qh-qc)/(a+b-a*b))
    hot, cold = h*(p1-p0), c*(p0-p1)
    work = (h-c)*p1 - (h-c)*p0
    check("Q6", "energy balance", work - hot - cold)
    check("Q6", "Otto efficiency when running", work - hot*(1 - c/h))
    check("Q6", "bath entropy production", -hot/th - cold/tc - (p1-p0)*(c/tc - h/th))

    # Dimensionless entropy, natural logarithms. For heat to the bath,
    # the initial bit entropy less the final one is the lower bound.
    error = s.Symbol("error", positive=True)
    binary = -error*s.log(error) - (1-error)*s.log(1-error)
    loss = s.log(2) - binary
    check("Q7", "limiting reset cost", s.limit(loss, error, 0, dir="+") - s.log(2))
    check("Q7", "unchanged bit", loss.subs(error, s.S.Half))
    check("Q7", "curvature", s.diff(loss, error, 2) - 1/(error*(1-error)))
    check("Q7", "bit exchange with a thermal qubit",
          (s.S.Half-error)*s.log((1-error)/error) - loss
          + s.log(2) + (s.log(error) + s.log(1-error))/2)


def gas_and_redshift():
    z, u, gamma = s.symbols("z u gamma", positive=True)
    density = s.exp(-z*(s.sqrt(1+u*u)-1))
    check("R1", "pressure by parts",
          s.diff(u**3*density, u) - (3*u**2 - z*u**4/s.sqrt(1+u*u))*density)
    check("R1", "speed numerator",
          s.integrate((gamma**2-1)*s.exp(-z*(gamma-1)), (gamma, 1, s.oo)) - 2*(1+z)/z**3)
    # With K = K₂(z), K₁/K₂ = −K'/K − 2/z. Use the modified Bessel
    # differential equation to eliminate K'' from the second derivative.
    K = s.Function("K")(z)
    ratio = -K.diff(z)/K - 2/z
    logZ = z + s.log(K) - s.log(z)
    cv = z**2 * logZ.diff(z, 2)
    check("R1", "kinetic energy", -z*logZ.diff(z) - (3 + z*(ratio-1)))
    check("R1", "heat capacity", cv.subs(K.diff(z, 2), (1+4/z**2)*K - K.diff(z)/z)
          - (3 + z*z*(1-ratio**2) - 3*z*ratio))

    n, m, t, gap = s.symbols("N1 N2 T gap", positive=True)
    q1, q2, mu, energy = s.symbols("Q1 Q2 mu E", real=True)
    t1, t2 = t/n, t/m
    check("R2", "balanced entropy slope", 1/(n*t1) - 1/(m*t2))
    check("R2", "redshifted work", n*q1 + m*q2 - t*(q1/t1 + q2/t2))
    check("R2", "resonant gaps", (gap/n)/t1 - (gap/m)/t2)
    check("R2", "probe readout at 3M", 1/(1+s.exp(900*s.log(2)/450)) - s.Rational(1, 5))
    check("R2", "probe readout at 8M", 1/(1+s.exp(900*s.log(2)/300)) - s.Rational(1, 9))
    check("R3", "neutral exchange", (mu/n)/t1 - (mu/m)/t2)
    check("R3", "occupation argument", (energy - mu/n)/t1 - (n*energy - mu)/t)
    check("R3", "particle and hole", 1/(1+s.exp(u)) + 1/(1+s.exp(-u)) - 1)


def radiation_and_gravity():
    nu, g, a, h, c, k, t, wavelength = s.symbols("nu g a h c k T wavelength", positive=True)

    def radiance(freq, temp):
        return 2*h*freq**3 / (c**2 * (s.exp(h*freq/(k*temp)) - 1))

    check("R4", "invariant specific intensity", radiance(g*nu, g*t)/g**3 - radiance(nu, t))
    check("R4", "bolometric factor", g*radiance(g*nu, g*t) - g**4*radiance(nu, t))
    converted = radiance(c/wavelength, t)*c/wavelength**2
    check("R4", "wavelength Jacobian", converted -
          2*h*c**2/(wavelength**5*(s.exp(h*c/(k*wavelength*t)) - 1)))

    redshifted = radiance(nu/a, t/a)/a
    check("R5", "photon occupation", (nu/a)/(t/a) - nu/t)
    check("R5", "number density", redshifted/(h*nu/a) - radiance(nu, t)/(h*nu*a**3))
    check("R5", "energy density", redshifted - radiance(nu, t)/a**4)
    check("R5", "entropy in a comoving volume", a**3*redshifted/(t/a) - radiance(nu, t)/t)

    n, theta, binding, radius = s.symbols("n theta B R", positive=True)
    energy = 3*n*theta/2 - binding/radius
    eq_radius = s.solve(3*n*theta - binding/radius, radius)[0]
    binding_energy = energy.subs(radius, eq_radius)
    check("R6", "virial energy", binding_energy + 3*n*theta/2)
    check("R6", "capacity in thermal energy units", s.diff(binding_energy, theta) + 3*n/2)
    check("R6", "thermal contraction", s.diff(eq_radius, theta) + binding/(3*n*theta**2))

    # Geometrised units. Require 0 < C < 8/9 and 0 ≤ x ≤ 1.
    C, x = s.symbols("C x", positive=True)
    surface, radial = s.sqrt(1-C), s.sqrt(1-C*x*x)
    clock = (3*surface - radial)/2
    p = (radial - surface)/(2*clock)
    check("R7", "hydrostatic balance",
          p.diff(x) + C*x*(1+p)*(1+3*p)/(2*(1-C*x*x)))
    check("R7", "Euler first integral", (1+p)*clock - surface)
    check("R7", "vacuum boundary", p.subs(x, 1))
    check("R7", "clock matching", clock.subs(x, 1) - surface)
    check("R7", "centre at compactness 5/9", p.subs({x: 0, C: s.Rational(5, 9)}) - s.S.One/3)
    check("R7", "weak field", s.limit(p/C, C, 0) - (1 - x*x)/4)
    pole = s.Rational(8, 9)
    check("R7", "central pressure pole",
          s.limit((pole-C)*p.subs(x, 0), C, pole, dir="-") - s.Rational(4, 27))


counts = Counter()


def main():
    counts.clear()
    quantum_states()
    quantum_processes()
    gas_and_redshift()
    radiation_and_gravity()
    if set(counts) != {f"{prefix}{i}" for prefix in "QR" for i in range(1, 8)}:
        raise AssertionError("Incomplete model coverage")
    print(" ".join(f"{key}={count}" for key, count in sorted(counts.items())))
    print(f"{sum(counts.values())} exact SymPy identities across {len(counts)} models")


if __name__ == "__main__":
    main()
