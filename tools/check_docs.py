"""Check ThermoKit's Markdown sources locally, without creating a site."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import subprocess
from urllib.parse import unquote, urlsplit

from model_example import example
import check_quantum_gr as batch
import check_thermal_fields as fields

ROOT = batch.ROOT
INDEX = Path("docs/README.md")
EXAMPLES = Path("docs/examples.md")


class Page(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.ids = set()
        self.links = []
        self.rows = []
        self.cell = None
        self.titles = self.equations = 0
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        if tag == "td":
            self.cell = ""
        values = dict(attrs)
        self.titles += tag == "h1"
        self.equations += tag == "math"
        if "id" in values:
            anchor = values["id"]
            if anchor in self.ids:
                raise ValueError(f"duplicate anchor #{anchor}")
            self.ids.add(anchor)
        for attr in ("href", "src", "poster"):
            if attr in values:
                self.links.append(values[attr])

    def handle_data(self, data):
        if self.cell is not None:
            self.cell += data

    def handle_endtag(self, tag):
        if tag == "td":
            self.row.append(self.cell.strip())
            self.cell = None
        if tag == "tr" and self.row:
            self.rows.append(self.row)


def render(path):
    # Match the reading pilot's Markdown dialect and MathML warning policy.
    result = subprocess.run(
        ["pandoc", "-f", "gfm+tex_math_dollars", "-t", "html5", "--mathml",
         "--wrap=none", "--no-highlight", "--fail-if-warnings"],
        input=(ROOT / path).read_bytes(), capture_output=True)
    if result.returncode:
        raise ValueError(f"{path}: {result.stderr.decode().strip()}")
    page = Page(result.stdout.decode())
    if page.titles != 1:
        raise ValueError(f"{path}: expected one title, found {page.titles}")
    return page


def check_links(pages, files):
    targets = files | {parent for path in files for parent in path.parents}
    indexed = {INDEX}
    count = 0
    for source, page in pages.items():
        for href in page.links:
            url = urlsplit(href)
            if url.scheme in {"https", "http", "mailto"} or url.netloc:
                continue
            path = source.parent / unquote(url.path) if url.path else source
            target = (ROOT / path).resolve().relative_to(ROOT)
            if target not in targets or not (ROOT / target).exists():
                raise ValueError(f"{source}: missing tracked target {href}")
            # HTML lab fragments are application state, not Markdown anchors.
            if target in pages and url.fragment and unquote(url.fragment) not in pages[target].ids:
                raise ValueError(f"{source}: missing Markdown anchor {href}")
            if source == INDEX:
                indexed.add(target)
            count += 1
    missing = sorted(set(pages) - indexed)
    if missing:
        raise ValueError(f"{INDEX}: add direct links to " + ", ".join(map(str, missing)))
    return count


def check_examples(rows, run):
    # Use the rendered table so a fenced or commented-out row cannot pass.
    keys = batch.KEYS + fields.KEYS
    if len(rows) != len(keys):
        raise ValueError(f"{EXAMPLES}: expected {len(keys)} examples, found {len(rows)}")
    outputs = 0
    for key, row in zip(keys, rows, strict=True):
        if len(row) != 4 or not all(row):
            raise ValueError(f"{EXAMPLES}: missing cells for {key}")
        model, _, name = row[0].partition(" ")
        if model != key or not name:
            raise ValueError(f"{EXAMPLES}: expected {key} and a case name, found {row[0]}")
        _, _, expected, _ = example(key, name, run)
        for label in row[1].split(","):
            if label.strip() not in expected:
                raise ValueError(f"{EXAMPLES}: unknown output {label.strip()} for {key} {name}")
        outputs += len(expected)
    return len(rows), outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="store_true", help="also run each example with native Rust")
    args = parser.parse_args()
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode()
    files = {Path(name) for name in tracked.split("\0") if name}
    sources = {INDEX, EXAMPLES} | {Path(name) for name in (
        "README.md", "THIRD_PARTY_NOTICES.md", "oracle/README.md", "wolfram/README.md")}
    sources.update(path for path in files if path.parts[0] == "docs" and path.suffix == ".md")
    pages = {path: render(path) for path in sorted(sources)}
    links = check_links(pages, files)
    print(f"{len(pages)} documents, {links} local links, "
          f"{sum(page.equations for page in pages.values())} MathML expressions")
    cases, outputs = check_examples(pages[EXAMPLES].rows, args.run)
    mode = "checked against native Rust" if args.run else "catalogued (Rust not run)"
    print(f"{cases} example cases, {outputs} outputs {mode}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        raise SystemExit(str(exc)) from exc
