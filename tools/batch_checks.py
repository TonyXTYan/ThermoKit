"""Common checks for the two batch suites. Importing this needs only Python."""
import json
import os
from pathlib import Path
import subprocess as sp
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
TARGET = Path(os.environ.get("CARGO_TARGET_DIR", ROOT / "rust" / "target")).resolve()
WASM = "wasm32-unknown-unknown"


def executable(name):
    return TARGET / "release" / "examples" / (name + (".exe" if os.name == "nt" else ""))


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


def read_cases(oracle, guide, keys, *, parse_float, first_code=None):
    """Check the ordered catalogue without rounding decimal inputs by accident."""
    data = json.loads((oracle / "cases.json").read_text(encoding="utf-8"), parse_float=parse_float)
    if data["version"] != 1 or list(data["models"]) != keys:
        raise ValueError(f"{oracle.name}: unexpected version or selector order")
    lines = guide.read_text(encoding="utf-8").splitlines()
    for offset, (key, model) in enumerate(data["models"].items()):
        prefix = f"- **{key} · "
        matches = [line for line in lines if line.startswith(prefix)]
        if len(matches) != 1:
            raise ValueError(f"{guide.name}: expected one entry for {key}, found {len(matches)}")
        line, = matches
        if first_code is not None and not line.startswith(f"{prefix}{first_code + offset} ·"):
            raise ValueError(f"{key} selector and documentation disagree")
        if not all("`" + ",".join(model[k]) + "`" in line for k in ("inputs", "outputs")):
            raise ValueError(f"{key} field order and documentation disagree")
    return data["models"]


def numeric(rows):
    return [list(map(float, row)) for row in rows]


def csv(rows):
    return "".join(",".join(map(str, row)) + "\n" for row in rows)


def native(code, rows, *, simd=False, invalid=False):
    args = [executable("quantum_gr"), str(code)] + (["--simd"] if simd else [])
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


class Comparison:
    """Keep the maximum fraction of the allowed error over all observations."""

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


def check_rust(spec, reference, *, first, comparison):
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


def check_gpu(spec, reference, *, first, comparison):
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


def wolfram_flags(interpreter):
    return ["-q", "-f"] if interpreter == "mathics" else ["-file"]


def check_wolfram(interpreter, labels, text, check, *, script, tag, assertions):
    """Send only inputs and require a complete, ordered report on stdout."""
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "inputs.csv"
        path.write_text(text, encoding="ascii", newline="\n")
        env = dict(os.environ, **{f"THERMO_{tag}_INPUT": str(path)})
        result = run(interpreter, *wolfram_flags(interpreter), script, env=env, stdout=sp.PIPE)
    lines = [line.strip() for line in result.stdout.splitlines() if line.strip()]
    expected = f"{tag}-PASS {assertions} {len(labels)}"
    if len(lines) != len(labels) + 1 or lines[-1] != expected:
        raise AssertionError("incomplete Wolfram check\n" + result.stdout[-2000:])
    for (key, name, status), line in zip(labels, lines[:-1], strict=True):
        if not line.startswith(tag + "="):
            raise AssertionError(f"unexpected Wolfram output at {key}/{name}: {line}")
        values = line.removeprefix(tag + "=")
        if status == "invalid":
            if values != "invalid":
                raise AssertionError(f"Wolfram accepted {key}/{name}")
        else:
            check.check(key, name, [float(v.replace("*^", "e")) for v in values.split(",")])
    check.finish()
    print(f"Wolfram Language: {assertions} assertions")


def lean_pins(repo):
    packages = json.loads((repo / "lake-manifest.json").read_text(encoding="utf-8"))["packages"]
    physlib = next(p["rev"] for p in packages if p["name"] == "Physlib")
    return (repo / "lean-toolchain").read_text(encoding="utf-8").strip(), physlib


def check_lean(oracle, sm, gr=None, qm=None):
    """Check coverage and compile any bridge against one set of dependencies."""
    sm = sm.resolve()
    run("lake", "build", cwd=sm)
    for check in ("CheckExamples.lean", "CheckAxioms.lean"):
        run("lake", "env", "lean", "scripts/" + check, cwd=sm)
    run("lake", "env", "lean", oracle / "Coverage.lean", cwd=sm)
    if not gr:
        return
    pins = lean_pins(sm)
    if lean_pins(gr) != pins or (qm and lean_pins(qm) != pins):
        raise ValueError("Lean toolchains and Physlib revisions must agree")
    # Compile in dependency order without changing the sibling manifests.
    files = []
    if qm:
        for name in ("Modes", "FockSpace", "Wick", "GaussianStates", "ThermalState"):
            files.append((qm.resolve(), Path(f"PhyslibQuantumMechanics/ManyParticles/{name}.lean")))
    files.append((gr.resolve(), Path("PhysLibRelativity/GR/SchwarzschildRadialNull.lean")))
    with tempfile.TemporaryDirectory() as temp:
        env = dict(os.environ, LEAN_PATH=temp)
        for repo, relative in files:
            dest = (Path(temp) / relative).with_suffix(".olean")
            dest.parent.mkdir(parents=True, exist_ok=True)
            run("lake", "env", "lean", f"--root={repo}", "-o", dest, repo / relative, env=env, cwd=sm)
        run("lake", "env", "lean", oracle / "Bridge.lean", cwd=sm, env=env)
