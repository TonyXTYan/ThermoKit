"""Test the batch readers and failure paths without optional toolchains."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))

import batch_checks as batch
import check_quantum_gr as quantum
import check_thermal_fields as fields


class BatchChecks(unittest.TestCase):
    def test_input_precision(self):
        # Q/R transport preserves the decimal literal. The field suite sends
        # the exact fraction corresponding to the rounded binary64 input.
        q = quantum.inputs()["Q1"]["cases"]
        self.assertIsInstance(next(row[2] for row in q if row[0] == "imaginary"), str)
        specs = fields.inputs()
        order = next(row for row in specs["E1"]["cases"] if row[0] == "order")
        self.assertIsInstance(order[4], float)
        labels, text = fields.wolfram_input({"E1": {"cases": [order]}})
        self.assertEqual(labels, [("E1", "order", "ok")])
        self.assertEqual(text, "15,2/1,1/1,3152519739159347/4503599627370496,0/1\n")

    def test_missing_duplicate_and_mismatched_contracts(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            spec = {"version": 1, "models": {"A": {"inputs": ["x", "y"], "outputs": ["z"]}}}
            (directory / "cases.json").write_text(json.dumps(spec))
            guide = directory / "guide.md"
            line = "- **A · 15 · Model.** Inputs `x,y`. Outputs `z`.\n"
            for text in ("", line * 2, line.replace("15", "14"), line.replace("x,y", "y,x")):
                with self.subTest(text=text), self.assertRaisesRegex(ValueError, "A"):
                    guide.write_text(text, encoding="utf-8")
                    batch.read_cases(directory, guide, ["A"], parse_float=float, first_code=15)

    def test_all_valid_references_satisfy_their_own_invariants(self):
        for suite in (quantum, fields):
            spec = suite.inputs()
            reference = json.loads((suite.ORACLE / "reference.json").read_text(encoding="utf-8"))["models"]
            check = suite.Comparison("stored", spec, reference)
            for key, model in spec.items():
                names = [name for name, state, *_ in model["cases"] if state != "invalid"]
                self.assertCountEqual(names, reference[key].keys())
                for name in names:
                    check.check(key, name, list(map(float, reference[key][name])))
            check.finish()

    def test_missing_or_incomplete_wolfram_output(self):
        report = "QGR=invalid\nQGR-PASS 40 1\n"
        for output in ("", report * 2, report.replace("40", "39"), report.replace("invalid", "0"),
                       report.replace("QGR=", "FIELDS=")):
            with self.subTest(output=output), patch.object(batch, "run") as run:
                run.return_value.stdout = output
                with self.assertRaises(AssertionError):
                    batch.check_wolfram("mathics", [("Q2", "bad", "invalid")], "2,0\n", Mock(),
                                        script="Check.wls", tag="QGR", assertions=40)

    def test_bridge_rejects_different_pins(self):
        for gr, qm in (("old", None), ("current", "old")):
            with self.subTest(gr=gr, qm=qm), patch.object(batch, "run") as run, \
                    patch.object(batch, "lean_pins", side_effect=["current", gr, qm]):
                with self.assertRaisesRegex(ValueError, "Physlib revisions"):
                    batch.check_lean(fields.ORACLE, batch.ROOT, batch.ROOT, batch.ROOT if qm else None)
                self.assertFalse(any("Bridge.lean" in str(call) for call in run.call_args_list))


if __name__ == "__main__":
    unittest.main()
