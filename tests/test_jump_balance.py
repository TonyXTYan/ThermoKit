import json
from pathlib import Path
import subprocess
import unittest
from fractions import Fraction as F

from oracle.jump_balance import jump_balance


class JumpBalance(unittest.TestCase):
    def test_matrix(self):
        cases = [(F(2, 3), (F(1, 5), q, a), (F(2, 5), q, 1))
                 for q in (0, F(3, 10), F(2, 5), 1) for a in (0, F(1, 2), 1)]
        cases += [(0, (1, 1, 1), (1, 1, 1)), (1, (0, 1, 1), (1, 1, 1))]
        script = """
          import {jumpBalance} from './js/jump-balance.js';
          const row = ([target,proposal,acceptance]) => ({target,proposal,acceptance});
          console.log(JSON.stringify(JSON.parse(process.argv[1]).map(([p,f,r]) =>
            jumpBalance({p, forward:row(f), reverse:row(r)}))));
        """
        rows = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", script, json.dumps(cases, default=float)],
            cwd=Path(__file__).resolve().parents[1]))
        keys = ["forward", "reverse", "missedForward", "missedReverse", "current", "stationary"]
        self.assertEqual(len(rows), len(cases))
        for case, row in zip(cases, rows):
            for key, expected in zip(keys, jump_balance(*case)):
                if expected is None:
                    self.assertIsNone(row[key])
                else:
                    self.assertAlmostEqual(row[key], float(expected), places=14)
