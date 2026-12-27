"""Cross-check the seventeen thermal field models with no browser or gallery."""
import argparse
import json
import math
from pathlib import Path
import subprocess as sp
import sys

import batch_checks as batch

ROOT = batch.ROOT
ORACLE = ROOT / "oracle" / "thermal_fields"
FIRST = 15
# Keep the selector order independent of the high-precision oracle. The
# timing tool also uses this list without importing numerical packages.
KEYS = [f"{family}{i}" for family in "EKFH" for i in range(1, 6 if family == "H" else 5)]


def inputs():
    # Thermal calculations start from binary64 values, including near poles.
    models = batch.read_cases(ORACLE, ROOT / "docs/thermal-fields-models.md", KEYS,
                              parse_float=float, first_code=FIRST)
    for key, spec in models.items():
        statuses = set(row[1] for row in spec["cases"])
        if statuses != {"ok", "f64", "invalid"}:
            raise ValueError(f"{key} missing a precision or domain case")
    return models


class Comparison(batch.Comparison):
    @staticmethod
    def error_fraction(key, field, got, ref, f32, expected=None):
        if not (math.isfinite(got) and math.isfinite(ref)):
            raise ValueError(f"non-finite {key} {field}")
        absolute, relative = (2e-6, 2e-5) if f32 else (1e-300, 1e-11)
        # Populations, spectral tails, subtracted correlations and tiny
        # transfers must survive on their own scale. The real and imaginary
        # components of a rotating coherence may genuinely pass through zero.
        if field in {
                "equilibrium", "up", "down", "population", "spectrum", "reverse", "weight",
                "occupation", "finalFactor", "variance", "entropy", "occupationB", "occupationF",
                "boson", "fermion", "dn", "du", "dp", "difference", "emitted", "excited",
                "transfer", "deltaEntropy", "remainingTime", "finalEntropy",
                "influx", "outflux", "heat", "distance", "slope", "power", "logRatio",
                "deltaX", "deltaT", "frequencyB", "frequencyF", "derivativeF", "linear",
                "minkowskiT", "minkowskiX", "properTime", "nx", "t0x", "contraction"}:
            absolute = 1e-37 if f32 else 1e-300
        if expected is not None and key == "E3" and field in {"reOut", "imOut"}:
            # Rotate the pair as a complex number. A component can vanish
            # by cancellation at any phase, even for a large coherence.
            scale = math.hypot(float(expected[1]), float(expected[2]))
            absolute = (1e-37 if f32 else 1e-300) + (2e-6 if f32 else 2e-15)*scale
        return abs(got-ref)/(absolute+relative*abs(ref))

    @staticmethod
    def invariants(key, row, y, f32):
        eps = 4e-5 if f32 else 3e-11

        def close(x, y):
            return math.isclose(x, y, rel_tol=eps, abs_tol=eps)

        def increment(change, final, initial, scale=1):
            # A rounded pair of endpoint values need not resolve the change
            # between them. Only this consistency test needs the two ulps.
            bits = 24 if f32 else 53
            slack = abs(scale)*(math.ulp(final)+math.ulp(initial))*2**(53-bits)
            return math.isclose(change, scale*(final-initial), rel_tol=eps, abs_tol=eps+slack)

        a, b, c, *v = y
        if key == "E1":
            ok = close(a, y[4]) and close(b, -y[5]) and math.hypot(c, y[3]) <= 1+eps
        elif key == "E2":
            ok = (close(b+c, row[2]) and close(b/(b+c), a) and increment(v[2], v[0], v[1])
                  and v[4] >= 0 and close(v[2]*v[3], v[4]))
        elif key == "E3":
            ok = (0 <= a <= 1+eps and b*b+c*c <= a*(1-a)+eps and 0.5-eps <= v[1] <= 1+eps
                  and increment(v[0], a, row[4], row[1]) and 0 <= v[2] <= 1+eps)
        elif key == "E4":
            ok = (c >= 0 and v[0] >= 0 and close(2*b, c-v[0]) and close(2*v[1], c+v[0])
                  and close(v[2], -row[0]*row[3]))
        elif key == "K1":
            ok = (a > 0 and b > 0 and close(v[0], v[1]) and close(v[2]*a, b)
                  and v[3] <= eps and 0 <= v[4] <= 1+eps)
        elif key == "K2":
            energy, pressure = row[1:3]
            ok = (a >= 0 and c >= energy*(1-eps)
                  and increment(energy-pressure, c, v[1])
                  and close(v[3], energy-3*pressure)
                  and close(v[4], energy**2+3*pressure**2))
        elif key == "K3":
            entropy = lambda weights: -math.fsum(x*math.log(x) for x in weights)
            ok = (min(y[:4]) > 0 and y[5] >= 0 and close(sum(y[:4]), sum(row[:4]))
                  and close(a-b, row[0]-row[1]) and close(c-y[3], row[2]-row[3])
                  and entropy(y[:4])+eps*max(1,abs(entropy(row[:4]))) >= entropy(row[:4]))
        elif key == "K4":
            ok = (a > 0 and min(y[1:]) >= 0 and close(c, 1+row[4]*b) and close(v[0], b*c)
                  and close(v[3], v[2]*a) and 3*v[4] <= v[3]*(1+eps))
        elif key == "F1":
            ok = (a > 0 and -1-eps <= c <= 0 and close(-c*row[2], v[0]) and v[1] >= 0
                  and 0 <= v[2] <= 1 and abs(b) <= 0.5+eps)
        elif key == "F2":
            ok = (b != 0 and c > 0 and close(c*(a*a+row[1]**2), 1)
                  and close(-row[2]*v[0]-b*v[1], 1) and close(b*v[0]-row[2]*v[1], 0))
        elif key == "F3":
            ok = (min(y) >= 0 and close(3*c, b) and close(3*v[0], v[1])
                  and close(v[2]*row[1], v[3]) and close(4*v[4], b))
        elif key == "F4":
            ok = (a*row[1] > 0 and b >= 0 and c > 0 and v[1] <= v[0]*(1-eps)
                  and v[0] < 0 and v[2] >= 0 and close(-4*math.pi**2*c*v[0], 1))
        elif key == "H1":
            ok = (0 <= a <= b and close(c, a+b) and close(c*v[0], a) and 0 <= v[1] <= 1+eps
                  and increment(v[2], v[1], row[4], row[1]))
        elif key == "H2":
            ok = close(a*c, v[0]) and close(2*math.pi*c, b) and close(a*row[2], v[3])
        elif key == "H3":
            ok = (0 < c <= 1 and close(v[0]*c, b) and close(v[3]*c, row[2])
                  and close(v[2]/v[0], (2*row[0]/row[1])**2))
        elif key == "H4":
            ok = (close(a, 4*b) and close(v[0], -2*b) and close(c*v[3], row[1])
                  and close(v[2], v[3]+4*math.pi*row[1]**2))
        elif key == "H5":
            ok = (close(a, b+v[4]) and row[1]*(1-eps) <= c <= row[0]*(1+eps)
                  and close(c+v[2], row[0]) and close(v[1]*c*c, row[2]) and v[3] <= 0)
        else:
            raise ValueError(key)
        if not ok:
            raise AssertionError(f"invariant failed: {key} {row} -> {y}")


def compare(spec, reference, gpu):
    batch.check_rust(spec, reference, first=FIRST, comparison=Comparison)
    if gpu:
        batch.check_gpu(spec, reference, first=FIRST, comparison=Comparison)


def wolfram_input(spec):
    """Exact dyadic rationals, including non-obvious distances to poles."""
    labels, lines = [], []
    for code, (key, model) in enumerate(spec.items(), FIRST):
        for name, kind, *values in model["cases"]:
            labels.append((key, name, kind))
            fields = [str(code)]
            for x in values:
                numerator, denominator = float(x).as_integer_ratio()
                fields.append(f"{numerator}/{denominator}")
            lines.append(",".join(fields))
    return labels, "\n".join(lines)+"\n"


def check_wolfram(interpreter, spec, ref):
    labels, text = wolfram_input(spec)
    check = Comparison(f"Wolfram Language ({interpreter})", spec, ref)
    batch.check_wolfram(interpreter, labels, text, check,
                        script="wolfram/CheckThermalFields.wls", tag="FIELDS", assertions=57)


def check_sweep(spec, gpu):
    from gpu.thermal_fields import eligible
    from oracle.thermal_fields.sweep import run
    varied, ref = {}, {}
    for code, (key, rows, values) in enumerate(run(), FIRST):
        # All rows are compared. The binary32 guard affects only the choice
        # of device, never whether a row is checked or how it is generated.
        cases = [[f"sample-{i}", "ok" if eligible(code, row) else "f64", *row]
                 for i, row in enumerate(rows)]
        if not cases or key in varied or sum(row[1] == "ok" for row in cases) < 0.8*len(rows):
            raise ValueError(f"insufficient sweep coverage for {key}")
        varied[key] = dict(spec[key], cases=cases)
        ref[key] = {row[0]: result for row, result in zip(cases, values, strict=True)}
    if list(varied) != KEYS:
        raise ValueError("missing sweep topic")
    print(f"Independent SciPy sweep: {sum(map(len, ref.values()))} rows")
    compare(varied, ref, gpu)


def check_physics(spec):
    """Use each solver's own output for subsequent operations and integrals."""
    from oracle.thermal_fields.physics import run

    widths = {code: len(model["outputs"]) for code, model in enumerate(spec.values(), FIRST)}
    for lanes, profile in [(1, "release"), (2, "simd")]:
        count, rows = run(lambda code, inputs: batch.native(code, inputs, simd=lanes == 2))
        print(f"Integrated physics, Rust ×{lanes}: {count} checks over {rows} rows")
        module = batch.TARGET / batch.WASM / profile / "thermokit.wasm"
        command = ["node", "tools/quantum-gr-wasm.mjs", module, str(lanes), "--stream"]
        with sp.Popen(command, cwd=ROOT, stdin=sp.PIPE, stdout=sp.PIPE, text=True) as proc:
            def solve(code, inputs):
                request = dict(code=code, rows=inputs, size=widths[code])
                print(json.dumps(request, allow_nan=False), file=proc.stdin, flush=True)
                return json.loads(proc.stdout.readline())["values"]

            if run(solve) != (count, rows):
                raise AssertionError("Wasm and native integral coverage differ")
        if proc.returncode:
            raise sp.CalledProcessError(proc.returncode, command)
        print(f"Integrated physics, Wasm ×{lanes}: {count} checks over {rows} rows")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sweep", action="store_true", help="also compare SciPy results and integrated physics")
    parser.add_argument("--gpu", action="store_true", help="require WebGPU execution")
    parser.add_argument("--wolfram", choices=["mathics", "wolframscript"])
    parser.add_argument("--lean", type=Path, metavar="STATISTICAL_MECHANICS")
    parser.add_argument("--quantum", type=Path, metavar="QUANTUM_MECHANICS")
    parser.add_argument("--relativity", type=Path, metavar="RELATIVITY")
    args = parser.parse_args()
    if (args.quantum or args.relativity) and not (args.lean and args.quantum and args.relativity):
        parser.error("use --lean, --quantum and --relativity together for the three-library check")
    batch.run(sys.executable, ORACLE / "symbolic.py")
    spec = inputs()
    batch.run(sys.executable, ORACLE / "reference.py")
    reference = json.loads((ORACLE / "reference.json").read_text(encoding="utf-8"))["models"]
    batch.build()
    compare(spec, reference, args.gpu)
    if args.sweep:
        check_sweep(spec, args.gpu)
        check_physics(spec)
    if args.wolfram:
        check_wolfram(args.wolfram, spec, reference)
    if args.lean:
        batch.check_lean(ORACLE, args.lean, args.relativity, args.quantum)
    print("All requested thermal field checks passed.")


if __name__ == "__main__":
    main()
