"""Check the Joule Box in offline Chromium: the pressure with WebGL 2, the picture with WebGPU, and then the whole page with a mouse, the keys and a finger.

Run it alone for a check against SwiftShader, which is a processor that acts as a card. Its timings say nothing about a real one.
--hardware asks for the machine's own card, and --time adds timings.
"""
import argparse
import base64
import json
import mimetypes
import shutil
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("--time", action="store_true")
args.add_argument("--hardware", action="store_true")
args = args.parse_args()
root = Path(__file__).resolve().parents[1]


folder = tempfile.TemporaryDirectory()
site = Path(folder.name)
subprocess.run(["node", "tests/joule-page.mjs", str(site)], cwd=root, check=True)


def serve(route, root=root):
    if "://localhost/" not in route.request.url:
        return route.abort()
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
        args=["--enable-unsafe-webgpu"] + ([] if args.hardware else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-webgpu-adapter=swiftshader", "--enable-features=Vulkan", "--use-vulkan=swiftshader"]))
    page = browser.new_page()
    page.route("**/*", lambda route: serve(route))
    page.goto("http://localhost/tests/joule-card.html" + ("?time" if args.time else ""))
    page.wait_for_function("/^(DONE|FAILED)/m.test(document.getElementById('said').textContent)", timeout=600000)
    said = page.inner_text("#said")
    print(said)
    page.close()
    if "FAILED" in said:
        raise SystemExit("The Joule Box differs on a graphics card")

    def lab(query="", **more):
        """The lab's page, ready and standing still."""
        context = browser.new_context(accept_downloads=True, **{"viewport": {"width": 1440, "height": 900}, **more})
        page = context.new_page()
        page.on("pageerror", lambda error: faults.append(str(error)))
        page.route("**/*", lambda route: serve(route, site))
        page.goto("http://localhost/lab/joule-box/index.html" + query)
        page.wait_for_selector('#lab[data-ready="yes"]')
        return page

    def need(ok, words):
        if not ok:
            raise SystemExit(words)
        print("ok", words)

    faults = []
    page = lab()
    need(page.inner_text(".called") == "Moka pot", "The lab opens on the moka pot")
    for words in ("Save", "Load", "Load preset…"):
        box = page.get_by_role("button", name=words, exact=True).bounding_box()
        need(0 <= box["y"] and box["y"] + box["height"] <= 900, f"{words} is in view when the page opens")
    page.click("#lab .bar .play")
    # A card for each tool and material, with the mouse and with the keys, inside the window and clear of the buttons.
    inks = page.locator(".tools [data-ink]")
    need(inks.count() == 37, "There are 37 tools and materials")
    page.mouse.move(700, 400)
    for n in range(37):
        inks.nth(n).scroll_into_view_if_needed() # before the pointer comes: a card goes when its column scrolls
        page.evaluate("() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))")
        inks.nth(n).hover()
        page.wait_for_function("name => !document.getElementById('tip').hidden && document.querySelector('#tip b').textContent === name", arg=inks.nth(n).inner_text().replace("\n", " ").strip(), timeout=3000)
        card, button = page.locator("#tip").bounding_box(), inks.nth(n).bounding_box()
        if not (card["x"] >= 0 and card["y"] >= 0 and card["x"] + card["width"] <= 1440 and card["y"] + card["height"] <= 900 and (card["x"] + card["width"] <= button["x"] or card["x"] >= button["x"] + button["width"])):
            raise SystemExit(f"The card of button {n} is out of place")
    print("ok Each of them has a card beside it")
    page.mouse.move(700, 400)
    need(page.locator("#tip").is_hidden(), "The card goes when the pointer leaves")
    page.locator("#rate").focus()
    page.keyboard.press("Shift+Tab")
    page.keyboard.press("Tab")
    need(page.inner_text("#tip b") == "Heat clock" and page.get_attribute("#rate", "aria-describedby") == "tip", "With the keys a setting explains itself too")
    page.keyboard.press("Escape")
    need(page.locator("#tip").is_hidden(), "Escape closes the card")
    # A sensor comes with its tool, from either button. The eraser takes it away, and rubs out what lies there.
    stage = page.locator("#box").bounding_box()
    middle = (stage["x"] + stage["width"] * 0.5, stage["y"] + stage["height"] * 0.8)
    many = page.locator("#list-t li").count()
    page.click("#add-t")
    need(page.locator("#list-t li").count() == many, "Add one puts no sensor anywhere by itself")
    need(page.get_attribute('#tools [data-ink="t"]', "aria-pressed") == "true" == page.get_attribute("#add-t", "aria-pressed"), "Both buttons for the thermometer are pressed")
    page.mouse.click(*middle)
    need(page.locator("#list-t li").count() == many + 1, "The next press puts a thermometer there")
    page.click('#tools [data-ink="erase"]')
    need(page.get_attribute("#add-t", "aria-pressed") == "false", "Another tool lets go of both")
    page.mouse.click(*middle)
    need(page.locator("#list-t li").count() == many, "The eraser takes the thermometer away")
    page.click("#lab .bar .undo")
    need(page.locator("#list-t li").count() == many + 1, "Undo brings it back")
    page.click("#lab .bar .undo")
    below = page.locator("#palette").bounding_box()["y"]
    page.locator('input[name="form"][value="rectangle"]').check(force=True)
    need(page.locator("#tall").is_visible() and page.locator("#palette").bounding_box()["y"] == below, "A rectangle has a height, and nothing moves for it")
    page.locator('input[name="form"][value="fill"]').check(force=True)
    need(page.locator("#size").is_disabled() and page.locator("#tall").is_hidden(), "Fill needs no width")
    page.mouse.move(middle[0] + 60, middle[1])
    before = page.inner_text("#here")
    page.mouse.click(middle[0] + 60, middle[1])
    page.mouse.move(middle[0] + 61, middle[1])
    need("Water" in before and "Water" not in page.inner_text("#here"), "The eraser empties all of the water with one press")
    page.click("#lab .bar .undo")
    page.mouse.move(middle[0] + 60, middle[1])
    need("Water" in page.inner_text("#here"), "Undo brings the water back")
    page.locator('input[name="form"][value="circle"]').check(force=True)
    # Chemistry has its own group and a burner, and a voltage only where there is an electrode.
    need(page.locator("#chemistry button").count() >= 7, "Chemistry has a group of its own")
    need(page.locator("#for-volts").is_hidden(), "No voltage without electrodes")
    page.click('#tools [data-ink="fire"]')
    need(page.get_attribute('#tools [data-ink="fire"]', "aria-pressed") == "true", "Fire is a tool")
    page.click('#tools [data-ink="heat"]')
    page.mouse.move(700, 400)
    # Save, another preset, load, undo.
    clock = page.inner_text("#lab .clock")
    with page.expect_download() as download:
        page.get_by_role("button", name="Save", exact=True).click()
    file = download.value.path()
    page.get_by_role("button", name="Load preset…").click()
    page.keyboard.press("Tab")
    page.locator(".lab-gallery .all button", has_text="Lava meets ice").focus()
    page.keyboard.press("Enter")
    need(page.inner_text(".called") == "Lava meets ice", "A preset opens with the keys")
    need("Undo" in page.inner_text(".news"), "It says that Undo brings the old box back")
    page.set_input_files('input[type="file"]', {"name": "box.json", "mimeType": "application/json", "buffer": Path(file).read_bytes()})
    page.wait_for_function("document.querySelector('.called').textContent === 'Your own box'")
    need("Moka pot" in page.inner_text("#try"), "A box from a file says so")
    if page.get_by_role("button", name="Pause").count():
        page.click("#lab .bar .play")
    page.click("#lab .bar .undo")
    need(page.inner_text(".called") == "Lava meets ice", "Undo brings back the one before it")
    with page.expect_download() as download:
        page.get_by_role("button", name="Save the picture").click()
    need(Path(download.value.path()).stat().st_size > 5000, "The picture can be saved")
    page.context.close()

    # The same picture from the card and from the canvas.
    page = lab("?scene=quench")
    page.wait_for_function("parseFloat(document.querySelector('.clock').textContent) > 0.4", timeout=60000)
    page.click("#lab .bar .play")
    page.click('[data-part="graphics"] summary')
    shots = []
    for which in ("canvas", "card", "canvas"):
        page.locator(f'input[name="drawn"][value="{which}"]').check(force=True)
        if which == "card":
            page.wait_for_function("!document.querySelector('canvas.light')?.hidden && /GPU/.test(document.getElementById('drawn-now').textContent)", timeout=30000)
        page.mouse.move(5, 5)
        page.wait_for_timeout(500)
        shots.append(base64.b64encode(page.locator("#lab .stage").screenshot()).decode())
    need(shots[0] == shots.pop(), "The box stands still while its picture changes")
    apart = page.evaluate("""async shots => {
        const [a, b] = await Promise.all(shots.map(async s => {
            const it = await createImageBitmap(await (await fetch("data:image/png;base64," + s)).blob()), c = new OffscreenCanvas(it.width, it.height).getContext("2d");
            c.drawImage(it, 0, 0);
            return c.getImageData(0, 0, it.width, it.height).data;
        }));
        // A pixel is odd where the other picture has nothing like it there or one pixel away: the edge of a square may fall on either side.
        const w = (await createImageBitmap(await (await fetch("data:image/png;base64," + shots[0])).blob())).width, h = a.length / 4 / w, map = new Float64Array(24 * 12);
        const near = (X, Y) => { let best = 999; for (let y = Math.max(0, Y - 1); y <= Math.min(h - 1, Y + 1); y++) for (let x = Math.max(0, X - 1); x <= Math.min(w - 1, X + 1); x++) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(a[4 * (Y * w + X) + k] - b[4 * (y * w + x) + k])); best = Math.min(best, d); } return best; };
        let odd = 0, sum = 0, bright = 0;
        for (let i = 0; i < a.length; i++) { sum += Math.abs(a[i] - b[i]); if (a[i] > 200) bright++; }
        for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) if (near(X, Y) > 12) { odd++; map[Math.floor(12 * Y / h) * 24 + Math.floor(24 * X / w)]++; }
        const most = Math.max(...map);
        return { odd: odd / (w * h), mean: sum / a.length, bright: bright / a.length, where: Array.from({ length: 12 }, (_, y) => Array.from(map.slice(24 * y, 24 * y + 24), (n) => (n ? Math.ceil(9 * n / most) : ".")).join("")) };
    }""", shots)
    print("The card's picture and the canvas's:", json.dumps(apart))
    need(apart["odd"] < 0.01 and apart["mean"] < 1.5, "The card draws what the canvas draws")
    page.context.close()

    # Each engine, and the timings.
    page = lab("?scene=lava")
    page.click('[data-part="graphics"] summary')
    for key, words in (("js", "JavaScript"), ("card", "GPU"), ("rust", "Rust")):
        page.locator(f'input[name="engine"][value="{key}"]').check(force=True)
        page.wait_for_function("words => document.getElementById('engine-now').textContent.includes(words + ',')", arg=words, timeout=60000)
        print("ok", page.inner_text("#engine-now"))
    page.click("#time")
    page.wait_for_function("/quick/.test(document.getElementById('timed').textContent)", timeout=120000)
    print("ok", page.inner_text("#timed"))
    need("less than 0.001 J" in page.inner_text("#check"), "The energy count closes after all three")
    page.context.close()

    # A phone: the buttons are in view, nothing is wider than the window, and the chosen tool says what it does.
    page = lab(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    box = page.get_by_role("button", name="Load preset…").bounding_box()
    need(box["y"] + box["height"] <= 844, "On a phone the buttons are in view too")
    need(page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Nothing is wider than the phone")
    page.locator('[data-ink="lava"]').tap()
    need("Molten stone" in page.inner_text("#about"), "A tap shows what the tool does")
    page.context.close()
    need(not faults, f"No error on the page {faults}")
    browser.close()
