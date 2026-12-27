"""Verify the fourteen headless calculations without loading or building a page."""
import argparse
import json
import math
import os
from pathlib import Path
import re
import subprocess as sp
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
ORACLE = ROOT / "oracle" / "quantum_gr"
TARGET = Path(os.environ.get("CARGO_TARGET_DIR", ROOT / "rust" / "target")).resolve()
NATIVE = TARGET / "release" / "examples" / "quantum_gr"
WASM = "wasm32-unknown-unknown"
KEYS = [f"{family}{i}" for family in "QR" for i in range(1, 8)]


def run(*args, cwd=ROOT, **kwargs):
    print("+", *args, flush=True)
    return sp.run(args, cwd=cwd, check=True, text=True, **kwargs)


def build():
    flags = ["--locked", "--offline", "--manifest-path", "rust/Cargo.toml"]
    env = dict(os.environ, CARGO_TARGET_DIR=str(TARGET))
    run("cargo", "test", *flags, env=env)
    run("cargo", "build", "--release", *flags, "--example", "quantum_gr", env=env)
    run("cargo", "build", "--release", *flags, "--target", WASM, "--lib", env=env)
    run("cargo", "rustc", "--profile", "simd", *flags, "--target", WASM,
        "--lib", "--", "-Ctarget-feature=+simd128", env=env)


def inputs():
    # Preserve every decimal digit in the Wolfram transport, especially
    # near the horizon and the central pressure singularity.
    data = json.loads((ORACLE / "cases.json").read_text(), parse_float=str)
    if data["version"] != 1 or list(data["models"]) != KEYS:
        raise ValueError("unexpected model versions or order")
    doc = (ROOT / "docs" / "quantum-gr-models.md").read_text()
    for key, spec in data["models"].items():
        paragraph = next(line for line in doc.splitlines() if line.startswith("- **" + key + " ·"))
        if not all("`" + ",".join(spec[k]) + "`" in paragraph for k in ("inputs", "outputs")):
            raise ValueError(f"{key} field order and documentation disagree")
    return data["models"]


def numeric(rows):
    return [list(map(float, row)) for row in rows]


def csv(rows):
    return "".join(",".join(map(str, row)) + "\n" for row in rows)


def native(code, rows, *, simd=False, invalid=False):
    args = [NATIVE, str(code)] + (["--simd"] if simd else [])
    result = sp.run(args, input=csv(rows), capture_output=True, text=True)
    if invalid:
        if result.returncode != 1 or result.stdout or "outside the physical domain" not in result.stderr:
            raise AssertionError(f"wrong domain result {code} {rows} {result}")
        return
    if result.returncode:
        raise RuntimeError(result.stderr)
    packed = len(rows) - len(rows) % 2 if simd else 0
    if result.stderr.strip() != f"rows={len(rows)} paired={packed}":
        raise AssertionError(f"native path mismatch {result.stderr}")
    return numeric(line.split(",") for line in result.stdout.splitlines())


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


class Comparison:
    """Keep the maximum fraction of the allowed error over all observations."""
    error_fraction = staticmethod(error_fraction)
    invariants = staticmethod(invariants)

    def __init__(self, label, spec, reference, *, f32=False):
        self.label = label
        self.spec = spec
        self.reference = reference
        self.inputs = {(key, name): list(map(float, args)) for key, model in spec.items()
                       for name, _, *args in model["cases"]}
        self.f32 = f32
        self.worst = (0., "")
        self.keys = set()
        self.count = 0

    def check(self, key, name, values):
        fields = self.spec[key]["outputs"]
        expected = self.reference[key][name]
        for field, raw, got in zip(fields, expected, values, strict=True):
            ref = float(raw)
            fraction = self.error_fraction(key, field, got, ref, self.f32, expected)
            case = f"{key}/{name}/{field}"
            if fraction > 1:
                raise AssertionError(f"{self.label} {case}: {got} vs {raw}, {fraction:.3g} times budget")
            self.worst = max(self.worst, (fraction, case))
        self.invariants(key, self.inputs[key, name], values, self.f32)
        self.keys.add(key)
        self.count += 1

    def finish(self):
        if self.keys != set(self.spec):
            raise AssertionError(f"{self.label} missed {set(self.spec) - self.keys}")
        print(f"{self.label}: {self.count} rows across all {len(self.spec)}, largest error "
              f"{self.worst[0]:.3g} of budget at {self.worst[1]}", flush=True)


def batch_cases(spec, first=1):
    batches, metadata = [], []
    for code, (key, model) in enumerate(spec.items(), first):
        cases = [r for r in model["cases"] if r[1] != "invalid"]
        size = len(model["outputs"])
        # Ensure even the last case uses a packed lane. Then exercise an
        # additional scalar tail and an empty batch on every model.
        cases += cases[:1] * (1 + len(cases) % 2)
        for group in (cases, [], *([r] for r in model["cases"] if r[1] == "invalid")):
            batches.append(dict(code=code, rows=numeric(r[2:] for r in group), size=size))
            metadata.append((key, [r[0] for r in group], bool(group and group[0][1] == "invalid")))
    return batches, metadata


def check_rust(spec, reference, *, first=1, comparison=Comparison):
    batches, meta = batch_cases(spec, first)
    for lanes in (1, 2):
        checker = comparison(f"Rust native ×{lanes}", spec, reference)
        wasm = comparison(f"Wasm ×{lanes}", spec, reference)
        module = TARGET / WASM / ("simd" if lanes == 2 else "release") / "thermokit.wasm"
        result = run("node", "tools/quantum-gr-wasm.mjs", module, str(lanes),
                     input=json.dumps(batches), stdout=sp.PIPE)
        packed = 0
        for batch, (key, names, invalid), reply in zip(batches, meta, json.loads(result.stdout), strict=True):
            rows = native(batch["code"], batch["rows"], simd=lanes == 2, invalid=invalid)
            if invalid:
                if reply != {"error": "domain"}:
                    raise AssertionError(f"Wasm ×{lanes} accepted {key} {names}")
                continue
            packed += reply["packed"]
            for name, rust_out, wasm_out in zip(names, rows, reply["values"], strict=True):
                checker.check(key, name, rust_out)
                wasm.check(key, name, wasm_out)
        checker.finish()
        wasm.finish()
        print(f"Wasm ×{lanes}: {packed} rows evaluated in SIMD pairs")


def check_gpu(spec, reference, *, first=1, comparison=Comparison):
    from gpu.quantum_gr import Device, SHAPES, PrecisionError, Unavailable, dispatch

    device = Device()
    print(f"WebGPU {device.info['device']} ({device.info['adapter_type']})", flush=True)
    gpu = comparison("WGSL forced", spec, reference, f32=True)
    replay = comparison("Binary64 replay", spec, reference)
    guarded = 0
    try:
        for code, (key, model) in enumerate(spec.items(), first):
            if SHAPES[code-1] != (len(model["inputs"]), len(model["outputs"])):
                raise AssertionError(f"{key} GPU shape mismatch")
            cases = [r for r in model["cases"] if r[1] == "ok"]
            rows = numeric(r[2:] for r in cases)
            direct = dispatch(device, code, rows)
            if direct.cpu_rows or direct.shader_rows != len(rows):
                raise AssertionError(f"{key} silent substitution")
            for case, values in zip(cases, direct.values, strict=True):
                gpu.check(key, case[0], values)
            for name, status, *args in model["cases"]:
                if status == "ok":
                    continue
                try:
                    dispatch(device, code, numeric([args]))
                except (PrecisionError if status == "f64" else ValueError):
                    continue
                raise AssertionError(f"GPU unexpectedly accepted {key} {name}")
            all_valid = [r for r in model["cases"] if r[1] != "invalid"]
            batch = dispatch(device, code, numeric(r[2:] for r in all_valid), fallback=native)
            if batch.shader_rows != len(rows) or batch.cpu_rows != len(all_valid)-len(rows):
                raise AssertionError(f"{key} wrong precision mix")
            guarded += batch.cpu_rows
            for case, value in zip(all_valid, batch.values, strict=True):
                if case[1] == "f64":
                    replay.check(key, case[0], value)
                elif value != direct.values[cases.index(case)]:
                    raise AssertionError(f"mixed replay order changed at {key} {case[0]}")
    finally:
        device.close()
    # Forced execution on a closed device must fail. A mixed batch request
    # with an explicit fallback must replay the original binary64 rows.
    for code, (key, model) in enumerate(spec.items(), first):
        cases = [r for r in model["cases"] if r[1] != "invalid"]
        rows = numeric(r[2:] for r in cases)
        try:
            # An ineligible input would fail the precision guard first.
            probe = next(args for _, status, *args in cases if status == "ok")
            dispatch(device, code, numeric([probe]))
        except Unavailable:
            pass
        else:
            raise AssertionError("lost device reported success")
        retried = dispatch(device, code, rows, fallback=native)
        if retried.cpu_rows != len(rows) or retried.shader_rows:
            raise AssertionError("wrong replay count")
        for case, values in zip(cases, retried.values, strict=True):
            replay.check(key, case[0], values)
    gpu.finish()
    replay.finish()
    print(f"{guarded} precision fallbacks and closed-device replay passed")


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
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "inputs.csv"
        path.write_text(csv(inputs))
        flags = ["-q", "-f"] if interpreter == "mathics" else ["-file"]
        result = run(interpreter, *flags, "wolfram/CheckQuantumGR.wls",
                     env=dict(os.environ, THERMO_QGR_INPUT=str(path)), stdout=sp.PIPE)
    lines = [s.strip() for s in result.stdout.splitlines() if s.strip()]
    matches = [line[4:] for line in lines if line.startswith("QGR=")]
    sentinel = re.fullmatch(r"QGR-PASS (\d+) (\d+)", lines[-1] if lines else "")
    if (not sentinel or int(sentinel[1]) != 40 or int(sentinel[2]) != len(labels)
            or len(matches) != len(lines)-1):
        raise AssertionError("incomplete Wolfram check\n" + result.stdout[-2000:])
    check = Comparison(f"Wolfram Language ({interpreter})", spec, reference)
    for (key, name, status), line in zip(labels, matches, strict=True):
        if status == "invalid":
            if line != "invalid":
                raise AssertionError(f"{key} {name} incorrect Wolfram domain check")
        else:
            check.check(key, name, [float(v.replace("*^", "e")) for v in line.split(",")])
    check.finish()
    print(f"Wolfram Language: {sentinel[1]} assertions")
    integration = run(interpreter, *flags, "wolfram/StellarGR.wls", stdout=sp.PIPE)
    if integration.stdout.strip() != "QGR-STELLAR-PASS 12":
        raise AssertionError("incomplete stellar check\n" + integration.stdout[-2000:])
    print("12 additional TOV surface and Fermi quadrature checks passed")


def check_lean(sm, gr):
    sm = sm.resolve()
    run("lake", "build", cwd=sm)
    for check in ("CheckExamples.lean", "CheckAxioms.lean"):
        run("lake", "env", "lean", "scripts/" + check, cwd=sm)
    run("lake", "env", "lean", ORACLE / "Coverage.lean", cwd=sm)
    if gr:
        gr = gr.resolve()
        if (gr / "lean-toolchain").read_text() != (sm / "lean-toolchain").read_text():
            raise ValueError("the two Lean toolchains must agree")
        def pin(root):
            packages = json.loads((root / "lake-manifest.json").read_text())["packages"]
            return next(p["rev"] for p in packages if p["name"] == "Physlib")
        if pin(gr) != pin(sm):
            raise ValueError("the two Physlib pins must agree")
        with tempfile.TemporaryDirectory() as tmp:
            rel = Path("PhysLibRelativity/GR/SchwarzschildRadialNull.lean")
            dest = (Path(tmp) / rel).with_suffix(".olean")
            dest.parent.mkdir(parents=True)
            run("lake", "env", "lean", f"--root={gr}", "-o", dest, gr / rel, cwd=sm)
            run("lake", "env", "lean", ORACLE / "Bridge.lean", cwd=sm,
                env=dict(os.environ, LEAN_PATH=tmp))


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
    check_rust(varied, reference)
    if gpu:
        check_gpu(varied, reference)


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
    ref = json.loads((ORACLE / "reference.json").read_text())["models"]
    if args.stellar:
        run(sys.executable, ORACLE / "stellar.py")
    build()
    check_rust(spec, ref)
    if args.gpu:
        check_gpu(spec, ref)
        check_gpu_protocol()
    if args.sweep:
        check_sweep(spec, args.gpu)
    if args.wolfram:
        check_wolfram(args.wolfram, spec, ref)
    if args.lean:
        check_lean(args.lean, args.relativity)
    print("All requested quantum and relativistic checks passed.")


if __name__ == "__main__":
    main()
