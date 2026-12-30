"""Exact two-state reference. Rows list target, proposal and preliminary acceptance."""
import sympy as sp


def jump_balance(p, forward, reverse):
    """Evaluate a transition matrix and solve its normalised fixed point."""
    def probability(x):
        v = sp.Rational(x)
        if not 0 <= v <= 1:
            raise ValueError("expected a probability")
        return v

    def trial(row):
        target, proposal, acceptance = map(probability, row)
        cap = proposal * acceptance
        keep = min(1, target / cap) if cap else 0
        return target, cap * keep

    p = probability(p)
    tf, f = trial(forward)
    tr, r = trial(reverse)
    matrix = sp.Matrix([[1 - f, f], [r, 1 - r]])
    initial = sp.Matrix([p, 1 - p])
    change = matrix.T * initial - initial
    x, y = sp.symbols("x y")
    law = sp.Matrix([x, y])
    fixed = sp.solve([*(matrix.T * law - law), x + y - 1], (x, y), dict=True)[0]
    stationary = fixed[x] if not fixed[x].free_symbols else None
    return f, r, tf - f, tr - r, change[1], stationary
