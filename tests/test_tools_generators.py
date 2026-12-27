"""Check generator output and reject malformed commands before replacing files."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class GeneratorArguments(unittest.TestCase):
    def reject(self, script, *args):
        # Use a copy so a regression cannot overwrite the checked-in files.
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / script
            path.parent.mkdir(parents=True)
            shutil.copyfile(ROOT / script, path)
            if script == "oracle/fluids.py":
                (path.parent / "CoolProp.py").touch()
            if "--wr" in args:
                # Stand in for optional imports. Parsing must fail before calculation.
                (path.parent / "mpmath.py").write_text("mp = None")
                (path.parent / "sympy_models.py").write_text("evaluate = None")
                (path.parent / "sympy.py").write_text("Rational = Integer = str")
            cmd = [sys.executable, "-S"] if path.suffix == ".py" else ["node"]
            result = subprocess.run([*cmd, script, *args], cwd=tmp, capture_output=True)
            self.assertNotEqual(result.returncode, 0, (script, args))
            self.assertIn(b"usage:", result.stderr.lower())
            self.assertEqual(result.stdout, b"")

    def test_build(self):
        self.reject("tools/build.mjs", "--chek")
        self.reject("tools/build.mjs", "--check", "--check")
        self.reject("tools/build.mjs", "--demos-only", "extra")

    def test_import(self):
        self.reject("tools/from-qmkit.mjs", "--sums", "extra")
        self.reject("tools/from-qmkit.mjs", "--write", "checkout", "--check")
        self.reject("tools/from-qmkit.mjs", "--write", "--check")

    def test_reference_and_equations(self):
        self.reject("oracle/fluids.py", "--chec")
        self.reject("oracle/reference.py", "--chec")
        self.reject("oracle/reference.py", "--check", "extra")
        self.reject("tools/contact-equations.py", "--check")

    def test_reference_bytes_ignore_console_encoding(self):
        result = subprocess.run(
            [sys.executable, "-S", "oracle/reference.py"], cwd=ROOT,
            env={**os.environ, "PYTHONIOENCODING": "utf-16"}, capture_output=True, check=True,
        )
        self.assertEqual(result.stdout, (ROOT / "oracle/cases.csv").read_bytes())

    def test_write_must_be_spelt_in_full(self):
        for script in ("oracle/models.py", "oracle/quantum_gr/reference.py", "oracle/thermal_fields/reference.py"):
            with self.subTest(script=script):
                self.reject(script, "--wr")


if __name__ == "__main__":
    unittest.main()
