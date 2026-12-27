"""Quadrature in mol, K and J, using L and kPa in 3D or m² and N/m in 2D."""

import sys
from decimal import Decimal as D, getcontext
from pathlib import Path

getcontext().prec = 50
R = D("1.380649e-23") * D("6.02214076e23")  # exact SI definitions


def work(nrt, volume_ratio, power):
    """Integrate P dV for P / P_start = (V / V_start)^(-power/3)."""
    # Substitute x = (V / V_start)^(1/3) so the integrand uses integer powers.
    if volume_ratio == 1:
        return D(0)
    width = (volume_ratio.ln() / 3).exp() - 1

    def f(x):
        return 3 * nrt * x ** (2 - power)

    # Romberg quadrature. Halve the trapezoid spacing and remove even powers of it.
    row = [width * (f(D(1)) + f(1 + width)) / 2]
    for i in range(1, 14):
        step = width / 2**i
        middle = sum(f(1 + j * step) for j in range(1, 2**i, 2))
        new = [row[0] / 2 + middle * step]
        for k, old in enumerate(row, 1):
            new.append(new[-1] + (new[-1] - old) / (4**k - 1))
        if abs(new[-1] - row[-1]) < D("1e-32"):
            return new[-1]
        row = new
    raise ArithmeticError("Work integral did not converge")


def cases(dim):
    # Vertices carry the exponent for the leg into them. A fixed volume gives zero work.
    def path(n, t, v, legs):
        start = n * R * t
        w = D(0)
        for name, temperature, volume, power in legs:
            w += work(n * R * t, D(volume) / v, power)
            t, v = temperature, volume
            pv = n * R * t
            du = (pv - start) * dim / 2
            yield name, pv / v, v, t, pv * dim / 2, w, du + w, du

    # P V^(5/3) stays fixed in 3D, P V² in 2D. The integration variable is x³ = V/V₀.
    power = 5 if dim == 3 else 6
    t_end = D(300) * 4 / 9 if dim == 3 else D(300) * 24 / 81
    for leg in [("gas", 300, 24, 0), ("isothermal", 300, 12, 3),
                ("isobaric", 600, 48, 0), ("isochoric", 600, 24, 0),
                ("adiabatic", t_end, 81, power)]:
        yield from path(1, 300, 24, [leg])
    yield from path(1, 300, 24, [("heat", 600, 24, 0), ("heat-first", 1200, 48, 0)])
    yield from path(1, 300, 24, [("expand", 600, 48, 0), ("expand-first", 1200, 48, 0)])

    # T^dim V² is constant along each adiabat. The cold temperature is half the hot one.
    factor = D(8).sqrt() if dim == 3 else D(2)
    yield from path(1, 600, 10, [("B", 600, 20, 3), ("C", 300, 20 * factor, power),
                                 ("D", 300, 10 * factor, 3), ("A", 600, 10, power)])
    yield from path(1, 600, 10, [("back-D", 300, 10 * factor, power), ("back-C", 300, 20 * factor, 3),
                                 ("back-B", 600, 20, power), ("back-A", 600, 10, 3)])


def number(x):
    return "0" if abs(x) < D("1e-28") else format(x, ".21g")


if sys.argv[1:] not in ([], ["--check"]):
    sys.exit("Usage: python3 oracle/reference.py [--check]")

lines = ["case,P,V,T,U,W,Q,dU"]
for dim, prefix in [(3, ""), (2, "2D-")]:
    for case, *values in cases(dim):
        lines.append(",".join([prefix + case, *map(number, values)]))
table = "\n".join(lines) + "\n"
if sys.argv[1:] == ["--check"]:
    if Path(__file__).with_name("cases.csv").read_text(encoding="utf-8") != table:
        sys.exit("Reference table differs from the calculation")
else:
    # Keep redirected CSV output in UTF-8 with LF endings on every platform.
    sys.stdout.buffer.write(table.encode("utf-8"))
