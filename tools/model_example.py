"""Inspect one named batch case. Add --run to compare it with native Rust."""
import argparse
from functools import cache
import json
import subprocess

import check_quantum_gr as batch
import check_thermal_fields as fields


@cache
def build_native():
    """Let Cargo check freshness once per invocation, even after a branch change."""
    subprocess.run(["cargo", "build", "--release", "--quiet", "--locked", "--offline",
                    "--manifest-path", "rust/Cargo.toml", "--example", "quantum_gr",
                    "--target-dir", batch.TARGET], cwd=batch.ROOT, check=True)


def example(key, name, run=False):
    """Return the selector, named inputs, reference and optional native result."""
    suite = fields if key in fields.KEYS else batch
    code = (fields.FIRST if suite is fields else 1) + suite.KEYS.index(key)
    model = suite.inputs()[key]
    rows = {label: args for label, state, *args in model["cases"] if state != "invalid"}
    if name not in rows:
        raise ValueError(f"choose a valid case for {key} from {', '.join(rows)}")
    inputs = dict(zip(model["inputs"], rows[name], strict=True))
    table = json.loads((suite.ORACLE / "reference.json").read_text(encoding="utf-8"))["models"]
    expected = dict(zip(model["outputs"], table[key][name], strict=True))
    actual = {}
    if run:
        build_native()
        values, = batch.native(code, [rows[name]])
        suite.Comparison("Native Rust", {key: model}, table).check(key, name, values)
        actual = dict(zip(model["outputs"], values, strict=True))
    return code, inputs, expected, actual


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("key", choices=batch.KEYS + fields.KEYS)
    parser.add_argument("case")
    parser.add_argument("--run", action="store_true", help="build and run the Rust example offline")
    args = parser.parse_args()
    try:
        code, inputs, expected, actual = example(args.key, args.case, args.run)
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    print(f"{args.key} / {args.case} (batch selector {code})")
    print("Inputs  " + ", ".join(f"{k}={v}" for k, v in inputs.items()))
    print(f"{'Output':<18} {'Stored reference':>40}" + ("     Native Rust (checked)" if actual else ""))
    for label, value in expected.items():
        print(f"{label:<18} {value:>40}" + (f" {actual[label]:>25.16g}" if actual else ""))


if __name__ == "__main__":
    main()
