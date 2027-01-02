"""Repeat ThermoKit checks. No optional tool is silently skipped when selected."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*command, cwd=ROOT):
    print("+", *command, flush=True)
    subprocess.run(command, cwd=cwd, check=True)


def wolfram(interpreter):
    # Mathics can exit with status zero on an incomplete input expression.
    # Check the final report against the shared fixtures as well as the exit code.
    flags = ["-file"] if interpreter == "wolframscript" else ["-q", "-f"]
    command = [interpreter, *flags, "wolfram/Check.wls"]
    print("+", *command, flush=True)
    result = subprocess.run(command, cwd=ROOT, stdout=subprocess.PIPE, text=True)
    print(result.stdout, end="", flush=True)
    result.check_returncode()
    cases = len((ROOT / "oracle/models.csv").read_text(encoding="utf-8").splitlines()) - 1
    expected = f"84 identities, {cases} reference cases, 0 failures"
    if result.stdout.rstrip().splitlines()[-1:] != [expected]:
        raise SystemExit("Missing or incomplete Wolfram Language verification report")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="include SymPy, Lean, Rust and CoolProp")
    for name in ("sympy", "lean", "rust", "fluids"):
        parser.add_argument("--" + name, action="store_true")
    parser.add_argument("--gpu", action="store_true",
                        help="compare WebGL 2 with CPU sweeps using Playwright and Chromium")
    parser.add_argument("--skip-base", action="store_true",
                        help="run only the selected checks when the base suite runs separately")
    parser.add_argument("--wolfram", choices=("wolframscript", "mathics"),
                        help="also run the Wolfram Language suite with this interpreter")
    args = parser.parse_args()

    if args.skip_base:
        if not any((args.all, args.sympy, args.fluids, args.lean, args.rust, args.wolfram, args.gpu)):
            parser.error("--skip-base requires at least one check")
    else:
        run("node", "tools/build.mjs", "--check")
        run("node", "--test", *sorted(str(p.relative_to(ROOT)) for p in (ROOT/"tests").glob("*.test.mjs")))
        run(sys.executable, "oracle/reference.py", "--check")
    if args.all or args.sympy:
        run(sys.executable, "oracle/symbolic.py")
        run(sys.executable, "oracle/models.py")
    if args.all or args.fluids:
        run(sys.executable, "oracle/fluids.py", "--check")
        run(sys.executable, "oracle/check_fluids.py")
        run(sys.executable, "oracle/joule_box.py")
    if args.all or args.lean:
        run("lake", "build", cwd=ROOT/"lean")
        run("lake", "env", "lean", "Check.lean", cwd=ROOT/"lean")
    if args.all or args.rust:
        flags = ["--locked", "--offline", "--manifest-path", "rust/Cargo.toml"]
        run("cargo", "test", *flags)
        run("cargo", "build", "--release", *flags)
        run("cargo", "build", "--release", *flags, "--target", "wasm32-unknown-unknown", "--lib")
        run("cargo", "rustc", "--profile", "simd", *flags, "--target", "wasm32-unknown-unknown",
            "--lib", "--", "-Ctarget-feature=+simd128")
        run("node", "tools/check-rust.mjs")
        run("node", "rust/tests/fluid-grid.mjs")
    if args.wolfram:
        wolfram(args.wolfram)
    if args.gpu:
        run(sys.executable, "tests/lattice-gpu.py")
        run(sys.executable, "tests/mixing-gpu.py")
        run(sys.executable, "tests/joule-gpu.py", "--time")


if __name__ == "__main__":
    try:
        main()
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        raise SystemExit(str(exc)) from exc
