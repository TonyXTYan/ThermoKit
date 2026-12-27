"""Regression checks for the guide index and the named batch examples."""
from pathlib import Path
import shutil
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))

import check_docs as docs
import model_example


class GuideChecks(unittest.TestCase):
    def test_index_and_fragments(self):
        guide = docs.Page('<h1 id="known">Guide</h1>')
        for markup, error in [
            ("", "add direct links"),
            ('<a href="missing.md">Missing</a>', "missing tracked target"),
            ('<a href="examples.md#gone">Old heading</a>', "missing Markdown anchor"),
            ('<a href="../tools/model_example.py">Untracked</a>', "missing tracked target"),
        ]:
            pages = {docs.INDEX: docs.Page(markup), docs.EXAMPLES: guide}
            with self.subTest(markup=markup), self.assertRaisesRegex(ValueError, error):
                docs.check_links(pages, set(pages))
        pages[docs.INDEX] = docs.Page('<a href="examples.md#known">OK</a>')
        self.assertEqual(docs.check_links(pages, set(pages)), 1)

    def test_example_is_a_rendered_table_row(self):
        page = docs.Page('<pre><code>| `Q1 imaginary` | `p0` | ... | ... |</code></pre>')
        with self.assertRaisesRegex(ValueError, "expected .* examples"):
            docs.check_examples(page.rows, False)

    @unittest.skipUnless(shutil.which("pandoc"), "rendering the example table requires Pandoc")
    def test_example_field_and_case_typos(self):
        rows = docs.render(docs.EXAMPLES).rows
        rows[0][1] = "p0, misspelt"
        with self.assertRaisesRegex(ValueError, "unknown output misspelt"):
            docs.check_examples(rows, False)
        rows[0][0] = "Q1 missing"
        with self.assertRaisesRegex(ValueError, "choose a valid case"):
            docs.check_examples(rows, False)

    def test_inspection_needs_no_rust(self):
        with patch.object(model_example, "build_native") as build:
            for key, name, code in [("Q3", "thermal", 3), ("H5", "end", 31)]:
                selector, inputs, expected, actual = model_example.example(key, name)
                self.assertEqual(selector, code)
                self.assertTrue(inputs and expected)
                self.assertFalse(actual)
            build.assert_not_called()

    def test_native_mismatch_fails(self):
        with patch.object(model_example, "build_native"), \
                patch.object(model_example.batch, "native", return_value=[[0.] * 4]):
            with self.assertRaisesRegex(AssertionError, "Q7/reset"):
                model_example.example("Q7", "reset", run=True)


if __name__ == "__main__":
    unittest.main()
