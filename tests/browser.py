"""Optional browser checks. Supply only dist/index.html to a network-isolated Chromium."""
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / "dist" / "index.html"
address = "http://localhost/thermokit/"
errors = []


def serve(route):
    if route.request.url == address:
        route.fulfill(path=bundle, content_type="text/html; charset=utf-8")
    else:
        errors.append(route.request.url)
        route.abort()


def chamber_colours(page):
    return page.eval_on_selector("#stage", """stage => {
        const swatch = document.createElementNS(stage.namespaceURI, "g");
        stage.append(swatch);
        const parts = [["#piston rect.piston-face", "ink"], ["#particles circle", "accent"], ["rect.gas-space", "well"]];
        const colours = parts.map(([selector, token]) => {
            swatch.style.fill = `var(--${token})`;
            const fill = getComputedStyle(stage.querySelector(selector)).fill;
            if (fill !== getComputedStyle(swatch).fill) throw Error(`${selector} should use --${token}, got ${fill}`);
            return fill;
        });
        swatch.remove();
        return colours;
    }""")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(offline=True, reduced_motion="reduce")
    page.set_default_timeout(4000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.goto(address)
    page.click("#motion")
    dark = chamber_colours(page)
    handle = page.locator("#piston circle").bounding_box()
    x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 120, steps=5)
    page.mouse.up()
    assert page.input_value("#volume") == "8"
    assert chamber_colours(page) == dark
    page.click("#theme")
    assert all(a != b for a, b in zip(dark, chamber_colours(page)))
    assert page.input_value("#volume") == "8"
    page.click("#theme")
    assert chamber_colours(page) == dark and page.input_value("#volume") == "8"
    page.select_option("#kind", "isochoric")
    assert page.is_hidden("#volume") and page.is_visible("#finalT")
    page.fill("#finalT", "600")
    assert "600.0" in page.inner_text("#readings")
    page.click("#reset")
    assert page.input_value("#volume") == "24"
    page.click("#guide")
    page.keyboard.press("Escape")
    page.click('nav a[href="#first-law"]')
    page.click("#next")
    page.click("#next")
    a = page.inner_text("#energy")
    page.select_option("#route", "expand")
    assert page.input_value("#time") == "2" and page.inner_text("#energy") != a
    page.click("#previous")
    page.click("#play")
    page.wait_for_function("Number(document.querySelector('#time').value) > 1.05")
    page.click("#play")
    page.click('nav a[href="#carnot"]')
    page.select_option("#mode", "pump")
    page.fill("#hot", "600")
    page.fill("#time", "2.5")
    page.click("#switch")
    assert "COP 2.00" in page.inner_text("#caption")
    page.click("#theme")
    page.click("#share")
    saved = page.input_value("article input")
    page.keyboard.press("Escape")
    before = page.inner_text("#energy")
    page.click("#reset")
    page.goto(saved)
    page.wait_for_selector("html[data-theme=light]")
    assert page.inner_text("#energy") == before and page.input_value("#time") == "2.5"
    with page.expect_download() as event:
        page.click("#save")
    svg = ET.parse(event.value.path())
    assert "Temperature" in svg.getroot()[0].text
    page.click("#credits")
    assert "MIT License" in page.inner_text("dialog")
    page.click("#close")
    for width in [320, 390, 768, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 820})
        for name in ["ideal-gas", "first-law", "carnot"]:
            page.click(f'nav a[href="#{name}"]')
            page.wait_for_selector(f'nav a[aria-current][href="#{name}"]')
            assert page.evaluate("document.body.scrollWidth <= innerWidth"), (width, name)
            assert "NaN" not in page.inner_text("body")
            assert page.is_visible("#stage")
            assert page.is_visible("#chart") == (width > 700)
            if width <= 700:
                page.click("#plot-view")
                assert page.is_visible("#chart") and page.is_hidden("#stage")
                page.click("#chamber-view")
                assert page.is_visible("#stage") and page.is_hidden("#chart")
    for width in [390, 1280]:
        page.set_viewport_size({"width": width, "height": 720})
        top = page.locator(".stage").bounding_box()["y"]
        page.locator("#credits").scroll_into_view_if_needed()
        assert abs(page.locator(".stage").bounding_box()["y"] - top) < 1
    page.set_viewport_size({"width": 390, "height": 720})
    page.click("#plot-view")
    page.click("#switch")
    page.click("#share")
    plot_url = page.input_value("article input")
    page.keyboard.press("Escape")
    page.click("#reset")
    page.goto(plot_url)
    page.wait_for_selector(".show-plot #chart")
    assert "Temperature" in page.get_attribute("#chart", "aria-label")
    page.goto(saved + "&embed=1")
    page.wait_for_selector("html.embed")
    assert not page.is_visible("header")

    # A mouse drag cannot catch the browser scrolling and cancelling a touch.
    phone = browser.new_page(offline=True, is_mobile=True, has_touch=True,
                             viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    phone.on("pageerror", lambda error: errors.append(str(error)))
    phone.route("**/*", serve)
    phone.goto(address)
    handle = phone.locator("#piston circle").bounding_box()
    x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    session = phone.context.new_cdp_session(phone)
    for step in range(6):
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x": x, "y": y + 15 * step}],
        })
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    assert phone.input_value("#volume") == "8" and phone.evaluate("scrollY") == 0

    phone.set_viewport_size({"width": 360, "height": 590})
    phone.goto(plot_url)
    phone.wait_for_selector(".show-plot #chart")
    assert phone.locator("#chart").bounding_box()["height"] >= 200
    phone.click("#chamber-view")
    assert phone.locator("#stage").bounding_box()["height"] >= 200
    browser.close()
assert not errors, errors
print("Browser passed with only the standalone document supplied")
