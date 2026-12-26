"""Repeat ThermoKit checks. No optional tool is silently skipped when selected."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*command, cwd=ROOT):
    print("+", *command, flush=True)
    subprocess.run(command, cwd=cwd, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--all", action="store_true", help="include SymPy, Lean, Rust and CoolProp")
    for name in ("sympy", "lean", "rust", "fluids"):
        parser.add_argument("--" + name, action="store_true")
    parser.add_argument("--wolfram", choices=("wolframscript", "mathics"),
                        help="also run the Wolfram Language suite with this interpreter")
    args = parser.parse_args()

    run("node", "tools/build.mjs", "--check")
    run("node", "--test", *sorted(str(p.relative_to(ROOT)) for p in (ROOT/"tests").glob("*.test.mjs")))
    run(sys.executable, "oracle/reference.py", "--check")
    if args.all or args.sympy:
        run(sys.executable, "oracle/symbolic.py")
        run(sys.executable, "oracle/models.py")
    if args.all or args.fluids:
        run(sys.executable, "oracle/fluids.py", "--check")
        run(sys.executable, "oracle/check_fluids.py")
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
        flags = ["-file"] if args.wolfram == "wolframscript" else ["-q", "-f"]
        run(args.wolfram, *flags, "wolfram/Check.wls")


if __name__ == "__main__":
    try:
        main()
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        raise SystemExit(str(exc)) from exc
