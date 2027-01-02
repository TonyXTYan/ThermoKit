"""Check the Joule Box on a graphics card, in offline Chromium: the pressure with WebGL 2, and the picture with WebGPU.

Run it alone for a check against SwiftShader, which is a processor that acts as a card. Its timings say nothing about a real one.
--hardware asks for the machine's own card, and --time adds timings.
"""
import argparse
import mimetypes
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("--time", action="store_true")
args.add_argument("--hardware", action="store_true")
args = args.parse_args()
root = Path(__file__).resolve().parents[1]


def serve(route):
    path = root / route.request.url.split("localhost/", 1)[1].split("?")[0].split("#")[0]
    if path.is_file():
        kind = "text/javascript" if path.suffix in (".js", ".mjs") else mimetypes.guess_type(path.name)[0] or "text/plain"
        route.fulfill(path=path, content_type=kind + "; charset=utf-8")
    else:
        route.fulfill(status=404, body="")


with sync_playwright() as playwright:
    chromium = Path(playwright.chromium.executable_path)
    browser = playwright.chromium.launch(
        executable_path=str(chromium) if chromium.is_file() else shutil.which("chromium"),
        args=["--enable-unsafe-webgpu"] + ([] if args.hardware else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-webgpu-adapter=swiftshader"]))
    page = browser.new_page()
    page.route("**/*", serve)
    page.goto("http://localhost/tests/joule-card.html" + ("?time" if args.time else ""))
    page.wait_for_function("/^(DONE|FAILED)/m.test(document.getElementById('said').textContent)", timeout=600000)
    said = page.inner_text("#said")
    print(said)
    browser.close()
if "FAILED" in said:
    raise SystemExit("The Joule Box differs on a graphics card")
