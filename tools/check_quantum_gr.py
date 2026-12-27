"""Verify the fourteen headless calculations without loading or building a page."""
import argparse
import json
import math
from pathlib import Path
import subprocess as sp
import sys

import batch_checks as batch
from batch_checks import ROOT, TARGET, native, numeric, run

ORACLE = ROOT / "oracle" / "quantum_gr"
KEYS = [f"{family}{i}" for family in "QR" for i in range(1, 8)]


def inputs():
    # Keep every digit of the Wolfram inputs near the horizon and the pressure pole.
    return batch.read_cases(ORACLE, ROOT / "docs/quantum-gr-models.md", KEYS, parse_float=str)


def error_fraction(key, field, got, ref, f32, expected=None):
    """Compare densities, spectra and tiny populations on their own scales."""
    if not (math.isfinite(got) and math.isfinite(ref)):
        raise ValueError(f"non-finite {key} {field}")
    atol, rtol = (2e-6, 2e-5) if f32 else (1e-12, 1e-11)
    if (key == "R4" and field in ("emittedNu", "receivedNu", "receivedLambda")
            or key == "R5" and field in ("numberDensity", "energyDensity", "entropyDensity")
            or key == "R3" and field == "occupation"
            or key == "Q1" and field in ("p0", "p1")
            or key == "Q3" and field == "entropy" and ref > 0
            or key == "R7" and field in ("pressure", "central", "gradient") and ref != 0):
        atol = 1e-37 if f32 else 1e-320
    return abs(got - ref) / (atol + rtol * abs(ref))


def invariants(key, row, result, f32):
    """Check relationships among computed values, in addition to each field."""
    eps = 3e-6 if f32 else 2e-12

    def close(a, b):
        return math.isclose(a, b, abs_tol=eps, rel_tol=eps)

    def state(p, x, y):
        return -eps <= p <= 1 + eps and x*x + y*y <= p*(1-p) + eps

    a, b, c, *rest = result
    if key == "Q1":
        p1, log_z, purity, entropy, mean = rest
        ok = (state(a, b, c) and close(a+p1, 1) and close(purity, a*a+p1*p1+2*(b*b+c*c))
              and abs(math.fsum((entropy, -mean, -log_z))) <= eps * max(1, abs(mean), abs(log_z)))
        if min(row[:2]) == 0 and row[2] == row[3] == 0:
            # When the ground level is at zero, log Z can be as small
            # as the excited population. Inspect the tail in relative terms.
            ok = ok and math.isclose(log_z, -math.log1p(-min(a, p1)), rel_tol=eps*10)
    elif key == "Q2":
        ok = close(rest[0]-a, rest[1]) and min(rest[1:]) >= -eps and 0 <= c <= 1
    elif key == "Q3":
        ok = state(a, b, c) and state(*rest[:3]) and rest[-1] >= -eps
        for p, x, y in (result[:3], rest[:3]):
            ok = ok and close(p*p+(1-p)**2+2*(x*x+y*y), rest[3])
    elif key == "Q4":
        ok = state(a, b, c) and close(rest[0], a*a+(1-a)**2+2*(b*b+c*c))
    elif key == "Q5":
        ok = (close(sum(result[:4]), 1) and min(result[:4]) >= -eps
              and close(math.log(result[6]), -result[5]) and result[7] >= -eps)
    elif key == "Q6":
        # The ledger can subtract two large, opposite heats. Scale its
        # rounding error to those terms. Work itself has its own reference.
        ok = abs(math.fsum((c, rest[0], -rest[1]))) <= eps * max(1, abs(c), abs(rest[0]))
        ok = ok and rest[2] >= -eps
    elif key == "Q7":
        ok = close(a-b, c) and close(row[2]*c, rest[0]) and c*rest[0] >= -eps
    elif key == "R1":
        ok = a > 0 and c >= 0 and close(rest[0], 1) and 0 <= rest[1] <= 1 + eps
    elif key == "R2":
        def odds(x):
            return math.exp(x)/(1+math.exp(x))
        ok = (close(c, odds(rest[3])) and close(rest[0], odds(rest[4]))
              and close(rest[1], row[3]*rest[2]))
    elif key == "R3":
        ok = a > 0 and 0 <= rest[0] <= 1 and close(math.exp(rest[1]), rest[0])
    elif key == "R4":
        ok = a > 0 and b > 0 and min(result[2:]) >= 0
        if min(c, rest[0]) > 1e-300:
            ok = ok and math.isclose(rest[0], c*row[0]**3, rel_tol=eps*5)
            ok = ok and math.isclose(rest[1], rest[0]*a**2*1e-6/299792458, rel_tol=eps*5)
    elif key == "R5":
        ok = (close(rest[1], rest[0]**(4/3)) and close(3*a*rest[4], 4*rest[3]))
    elif key == "R6":
        ok = a > 0 and b < 0 and rest[3] < 0 and close(rest[2], b/2)
    elif key == "R7":
        ok = b > 0 and c >= 0 and rest[0] <= 0 and c <= rest[1]+eps
    else:
        raise ValueError("unknown model")
    if not ok:
        raise ArithmeticError(f"{key} invariant failed for {result}")


class Comparison(batch.Comparison):
    error_fraction = staticmethod(error_fraction)
    invariants = staticmethod(invariants)


def compare(spec, reference, gpu):
    batch.check_rust(spec, reference, first=1, comparison=Comparison)
    if gpu:
        batch.check_gpu(spec, reference, first=1, comparison=Comparison)


def check_gpu_protocol():
    """Verify validation and all-or-nothing replay across an interrupted batch."""
    from gpu.quantum_gr import CHUNK, Device, PrecisionError, Unavailable, dispatch

    class Malformed:
        def compute(self, code, rows):
            return [[] for _ in rows]

    for bad, error in (([0.5], ValueError), ([0.5, math.nan, 1], ValueError),
                       ([0.5, 0, 1], PrecisionError)):
        try:
            dispatch(Malformed(), 7, [bad])
        except error:
            continue
        raise AssertionError("malformed input or device output accepted")

    class Interrupted(Device):
        calls = 0

        def _chunk(self, code, rows):
            self.calls += 1
            if self.calls == 2:
                raise Unavailable("second device chunk lost")
            return super()._chunk(code, rows)

    device = Interrupted()
    try:
        # One CPU-only input followed by a full chunk and one further row.
        # The first device result must also be discarded on the loss.
        rows = [[0.5, 1e-14, 1.]] + [[0.5, 0.01, 1.+i/CHUNK] for i in range(CHUNK+1)]
        result = dispatch(device, 7, rows, fallback=native)
        if (device.calls != 2 or result.cpu_rows != len(rows) or result.shader_rows
                or result.values != native(7, rows)):
            raise AssertionError("interrupted batch did not replay every original input")
    finally:
        device.close()
    print("GPU shape checks and full replay after a second-chunk loss passed")


def check_wolfram(interpreter, spec, reference):
    inputs = []
    labels = []
    for code, (key, model) in enumerate(spec.items(), 1):
        for name, status, *values in model["cases"]:
            inputs.append([code, *values])
            labels.append((key, name, status))
    check = Comparison(f"Wolfram Language ({interpreter})", spec, reference)
    batch.check_wolfram(interpreter, labels, batch.csv(inputs), check,
                        script="wolfram/CheckQuantumGR.wls", tag="QGR", assertions=40)
    integration = run(interpreter, *batch.wolfram_flags(interpreter), "wolfram/StellarGR.wls", stdout=sp.PIPE)
    if integration.stdout.strip() != "QGR-STELLAR-PASS 12":
        raise AssertionError("incomplete stellar check\n" + integration.stdout[-2000:])
    print("12 additional TOV surface and Fermi quadrature checks passed")


def check_sweep(spec, gpu):
    # Independent ordinary inputs. Keep these separate from the high-precision
    # cases so the extra SciPy dependency is always optional.
    from oracle.quantum_gr.sweep import run as sweep
    varied, reference = {}, {}
    for key, rows, outputs in sweep():
        if key in varied or not rows or len(rows) != len(outputs):
            raise ValueError(f"missing or duplicate sweep data for {key}")
        cases = [[f"sweep-{i}", "ok", *row] for i, row in enumerate(rows)]
        varied[key] = dict(spec[key], cases=cases)
        reference[key] = {row[0]: expected for row, expected in zip(cases, outputs, strict=True)}
    if list(varied) != KEYS:
        raise ValueError("incomplete SciPy sweep")
    print(f"Independent SciPy checks on {sum(map(len, reference.values()))} rows")
    compare(varied, reference, gpu)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stellar", action="store_true", help="recheck the stellar references with SciPy")
    parser.add_argument("--sweep", action="store_true", help="also compare independent SciPy calculations")
    parser.add_argument("--gpu", action="store_true", help="require a WebGPU compute adapter")
    parser.add_argument("--wolfram", choices=["mathics", "wolframscript"])
    parser.add_argument("--lean", type=Path, metavar="STATISTICAL_MECHANICS")
    parser.add_argument("--relativity", type=Path, metavar="RELATIVITY", help="also compile the Lean bridge")
    args = parser.parse_args()
    if args.relativity and not args.lean:
        parser.error("--relativity requires --lean")
    spec = inputs()
    run(sys.executable, ORACLE / "symbolic.py")
    run(sys.executable, ORACLE / "reference.py")
    ref = json.loads((ORACLE / "reference.json").read_text(encoding="utf-8"))["models"]
    if args.stellar:
        run(sys.executable, ORACLE / "stellar.py")
    batch.build()
    compare(spec, ref, args.gpu)
    if args.gpu:
        check_gpu_protocol()
    if args.sweep:
        check_sweep(spec, args.gpu)
    if args.wolfram:
        check_wolfram(args.wolfram, spec, ref)
    if args.lean:
        batch.check_lean(ORACLE, args.lean, args.relativity)
    print("All requested quantum and relativistic checks passed.")


if __name__ == "__main__":
    main()
