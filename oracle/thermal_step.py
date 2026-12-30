"""Independent SymPy reference from the individual stochastic stages."""
import sympy as sp


def coefficients(method, step):
    """Return a, b², limiting variance (None outside strict contraction)."""
    s = sp.sympify(step)
    if s.is_finite is not True or s.is_positive is not True:
        raise ValueError("expected a positive finite step")
    if isinstance(s, sp.Float):
        s = sp.Rational(s)
    x, noise, y = sp.symbols("x noise y", real=True)
    kick = sp.sqrt(2 * s) * noise
    predict = x - s * x + kick
    if method == "euler":
        update = predict
    elif method == "heun":
        update = x - s * (x + predict) / 2 + kick
    elif method == "midpoint":
        update = sp.solve(y - x + s * (x + y) / 2 - kick, y)[0]
    elif method == "exact":
        # Integrate the squared impulse response of the linear mode.
        v = sp.integrate(2 * sp.exp(-2 * y), (y, 0, s))
        update = sp.exp(-s) * x + sp.sqrt(v) * noise
    else:
        raise ValueError("unknown thermal step")
    a, b = (sp.diff(update, z) for z in (x, noise))
    return a, b**2, sp.simplify(b**2 / (1 - a**2)) if abs(a) < 1 else None
