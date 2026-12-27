"""Domain checks before packing, and the binary32 envelope for selectors 15–31."""
from math import exp, hypot, log, log1p, pi, sqrt

# E1..4, K1..4, F1..4, H1..5. Keep this order in the batch protocol.
SHAPES = ((4, 6), (4, 8), (7, 7), (4, 6),
          (7, 8), (4, 8), (8, 8), (5, 8),
          (4, 6), (4, 5), (2, 8), (2, 6),
          (5, 7), (4, 8), (3, 8), (2, 7), (4, 8))
FIRST = 15


def valid(code, row):
    """Called after the common shape and finiteness checks."""
    a, b, *rest = row
    if code == 15:
        return a > 0 and b >= 0 and 0 <= row[3] <= a
    if code == 16:
        return a > 0 and b >= 0 and rest[0] > 0 and 0 < rest[1] < 1
    if code == 17:
        gamma, t, p, x, y = rest
        return (a > 0 and b >= 0 and gamma > 0 and t >= 0 and 0 <= p <= 1
                and hypot(x, y) <= sqrt(p*(1-p))*(1+2**-50))
    if code == 18:
        return min(row[:3]) > 0
    if code == 19:
        pt, _, _, beta, mu = rest
        return a >= 0 and pt >= 0 and any(row[:3]) and beta > 0 and mu <= a
    if code == 20:
        return a >= 0 and b > 0 and 0 <= rest[0] <= b
    if code == 21:
        t, m, p = row[5:]
        return min(row[:5]) > 0 and t >= 0 and m >= 0 and p > 0
    if code == 22:
        t, mu, sign = rest
        return (min(a, b) >= 0 and (a > 0 or b > 0) and t > 0
                and (sign == -1 or sign == 1 and mu <= a and (mu < a or b > 0)))
    if code == 23:
        return a > 0 and b > 0 and 0 <= rest[1] <= a
    if code == 24:
        return a > 0 and b > 0 and int(rest[1]) == rest[1] and abs(rest[1]) < 2**52
    if code == 25:
        return a > 0 and b >= 0
    if code == 26:
        return a >= 0 and b != 0
    if code == 27:
        coupling, t, p = rest
        return min(a, b) >= 0 and max(a, b) > 0 and coupling > 0 and t >= 0 and 0 <= p <= 1
    if code == 28:
        return min(a, b) > 0 and rest[1] >= 0
    if code == 29:
        return a > 0 and b > 2*a and rest[0] > 0
    if code == 30:
        return a > 0 and b > -a
    if code == 31:
        return a > b > 0 and rest[0] > 0 and 0 <= rest[1] <= 1
    return False


def _separated(x, y, *, equal=True, threshold=0.025):
    """A difference well resolved after rounding both operands to f32."""
    if x == y:
        return equal
    return abs(x-y) >= threshold*max(abs(x), abs(y))


def _resolved_heat(p, x):
    # Heat, slope and distance all include q−p. The error in exp(x)
    # grows with |x| when the energy or temperature is rounded to f32.
    return ((p == 0.5 and x == 0) or
            _separated(p, 1/(1+exp(x)), equal=False, threshold=0.08 if x <= 2 else 0.2))


def eligible(code, row):
    """Conservative guards independent of the test set and reference outputs.

    Exponents, offsets from boundaries, resonances and near-cancelling
    observables each need different bounds. An ineligible row can only
    be run with explicit binary64 replay.
    """
    if any(abs(x) > 1e4 or 0 < abs(x) < 1e-6 for x in row):
        return False
    a, b, *rest = row
    if code == 15:
        time, tau = rest
        return (a*b <= 40 and abs(time*b) <= 12 and _separated(a, tau)
                and _separated(a, 2*tau))
    if code == 16:
        _, p = rest
        if p > 0.98 or a*b > 35:
            return False
        affinity = log1p(-p)-log(p)-a*b
        return (p == 0.5 and b == 0) or abs(affinity) > 0.04*max(1, a*b)
    if code == 17:
        rate, time, p, _, _ = rest
        return (a*b <= 35 and abs(time*b) <= 12 and rate*time <= 35
                and _resolved_heat(p, a*b))
    if code == 18:
        eta, w = rest
        return a*abs(w) <= 35 and _separated(b, abs(w)) and eta >= 0.001*b
    if code == 19:
        pt, y, boost, beta, mu = rest
        if max(abs(y), abs(boost), abs(y-boost)) > 6:
            return False
        e = hypot(a, b, pt)
        plus = (e+b) if b >= 0 else (a*a+pt*pt)/(e-b)
        minus = (e-b) if b <= 0 else (a*a+pt*pt)/(e+b)
        er = (plus*exp(-y)+minus*exp(y))/2
        return (beta*max(er, abs(mu)) <= 14 and _separated(er, mu, equal=False)
                and (boost == 0 or _separated(plus*exp(-boost), minus*exp(boost), equal=False, threshold=0.1)))
    if code == 20:
        return abs(rest[1]) <= 6 and (_separated(b, 3*rest[0], equal=False)
                                      or b == 3*rest[0] and float(b).is_integer() and float(rest[0]).is_integer())
    if code == 21:
        c, d, w, t, _, _ = rest
        exact = a*b == c*d and all(float(x).is_integer() for x in row[:4]) and a*b < 2**24
        return (_separated(a*b, c*d, equal=False, threshold=0.04) or exact) and w*t*sum(row[:4]) <= 60
    if code == 22:
        t, mu, sign = rest
        e = hypot(a, b)
        # Bose variance grows as 1/x² at the pole, even if e rounds to m.
        x = ((a-mu) + b*(b/(e+a)))/t
        return ((sign < 0 or x >= 1e-18) and abs(x) <= 35 and
                (mu == a or max(e, abs(mu)) <= 40*t and _separated(e, mu, equal=False)))
    if code == 23:
        xi, tau = rest
        return (a*max(b, abs(xi)) <= 35 and _separated(a, tau) and _separated(a, 2*tau))
    if code == 24:
        return abs(rest[1]) <= 4096
    if code == 25:
        return b/a <= 35
    if code == 26:
        return abs(a*b) <= 20
    if code == 27:
        coupling, time, p = rest
        if a == 0:
            return coupling**2*b*time/(2*pi) <= 35
        x = 2*pi*b/a
        return (x <= 35 and coupling**2*(b+a/pi)*time/(2*pi) <= 35
                and _resolved_heat(p, x))
    if code == 28:
        return abs(b*rest[0]) <= 15 and 2*pi*a*rest[1] <= 35
    if code == 29:
        return b >= 2.1*a and 8*pi*a*rest[0] <= 35
    if code == 30:
        return _separated(a, -b)
    if code == 31:
        return _separated(a, b) and _separated(1, rest[1])
    return False
