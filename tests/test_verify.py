"""Checks for the verification runner that need no optional toolchains."""
import contextlib
import io
import subprocess
import sys
import unittest
from unittest.mock import patch

from tools import verify


class VerificationTest(unittest.TestCase):
    def invoke(self, *args):
        with patch.object(sys, "argv", ["verify.py", *args]), patch.object(verify, "run") as run:
            verify.main()
            return run

    def test_browser_check_is_explicit(self):
        calls = [call.args for call in self.invoke("--skip-base", "--gpu").call_args_list]
        self.assertEqual(calls, [(sys.executable, f"tests/{name}-gpu.py") for name in ("lattice", "mixing")] + [(sys.executable, "tests/joule-gpu.py", "--time")])
        for call in self.invoke("--all").call_args_list:
            self.assertFalse({"tests/lattice-gpu.py", "tests/mixing-gpu.py"} & set(call.args))

    def test_empty_selection_is_an_error(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
            self.invoke("--skip-base")
        self.assertEqual(error.exception.code, 2)

    def test_interpreter_must_finish_all_cases_and_return_success(self):
        cases = len((verify.ROOT / "oracle/models.csv").read_text(encoding="utf-8").splitlines()) - 1
        report = f"83 identities, {cases} reference cases, 0 failures\n"
        with patch.object(subprocess, "run") as run, contextlib.redirect_stdout(io.StringIO()):
            for output in ("", "Syntax::sntxi: Incomplete expression\n",
                           report.replace("83 identities", "82 identities"),
                           report + "Verification aborted\n",
                           report.replace(f"{cases} reference", "1 reference"),
                           report.replace("0 failures", "1 failures")):
                run.return_value = subprocess.CompletedProcess([], 0, stdout=output)
                with self.assertRaises(SystemExit):
                    verify.wolfram("mathics")
            run.return_value = subprocess.CompletedProcess([], 1, stdout=report)
            with self.assertRaises(subprocess.CalledProcessError):
                verify.wolfram("mathics")
            run.return_value = subprocess.CompletedProcess([], 0, stdout="Starting\n" + report + "\n")
            for program, flags in [("mathics", ["-q", "-f"]), ("wolframscript", ["-file"])]:
                verify.wolfram(program)
                self.assertEqual(run.call_args.args[0], [program, *flags, "wolfram/Check.wls"])
