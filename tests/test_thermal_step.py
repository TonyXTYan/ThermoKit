import json
from pathlib import Path
import subprocess
import unittest

import sympy as sp

from oracle.thermal_step import coefficients


class ThermalStep(unittest.TestCase):
    def test_small_coefficients(self):
        a, _, _ = coefficients("midpoint", 2 + 2**-26)
        self.assertEqual(a, -sp.Rational(1, 268435457))
        for method in ("euler", "heun", "midpoint", "exact"):
            _, b2, _ = coefficients(method, 1e-100)
            self.assertEqual(float(b2), 2e-100)

    def test_stages(self):
        cases = [(method, s) for method in ("euler", "heun", "midpoint", "exact")
                 for s in ("1/8", "1/2", "5/4", "2", "7")]
        args = json.dumps([(m, float(sp.Rational(s))) for m, s in cases])
        script = """
          import {thermalStep} from './js/thermal-step.js';
          console.log(JSON.stringify(JSON.parse(process.argv[1]).map(p => thermalStep(...p))));
        """
        rows = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", script, args], cwd=Path(__file__).resolve().parents[1]))
        self.assertEqual(len(rows), len(cases))
        for case, row in zip(cases, rows):
            a, b2, variance = coefficients(*case)
            self.assertAlmostEqual(row["a"], float(a), places=13)
            self.assertAlmostEqual(row["noiseVariance"], float(b2), places=13)
            self.assertEqual(row["stable"], variance is not None)
            if variance is None:
                self.assertIsNone(row["variance"])
            else:
                self.assertAlmostEqual(row["variance"], float(variance), places=13)
