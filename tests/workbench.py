"""Exercise the workbench in isolated Chromium using only dist/index.html."""
import shutil
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright


BUNDLE = Path(__file__).resolve().parents[1] / "dist" / "index.html"
ADDRESS = "http://localhost/thermokit/"
# The burner shares the Brayton picker entry but has its own apparatus and plots.
LABS = (
    "ideal-gas", "temperature", "first-law", "carnot", "engines", "four-stroke",
    "stirling", "brayton", "combustion", "ramjet", "staged-combustion", "rankine",
    "refrigeration", "vortex", "entropy", "mixing", "boltzmann", "brownian",
    "ising", "lattice", "quantum", "radiation", "phases", "feedback", "bosons", "rubber",
)


def offline_page(browser, errors, phone=False):
    viewport = {"width": 390, "height": 844} if phone else {"width": 1366, "height": 768}
    page = browser.new_page(viewport=viewport, offline=True, reduced_motion="reduce",
                            is_mobile=phone, has_touch=phone)
    page.set_default_timeout(4000)
    page.on("pageerror", lambda error: errors.append((page.url, str(error))))

    def serve(route):
        if route.request.url == ADDRESS:
            route.fulfill(path=BUNDLE, content_type="text/html; charset=utf-8")
        else:
            errors.append(("Unexpected request", route.request.url))
            route.abort()

    page.route("**/*", serve)
    return page


def settings(url):
    return dict(parse_qsl(urlsplit(url).fragment.partition("?")[2]))


def geometry(page):
    """Both visible drawings and the paused playhead must stay put."""
    return page.evaluate("""() => {
        const rect = selector => {
            const {x,y,width,height} = document.querySelector(selector).getBoundingClientRect();
            return [x,y,width,height];
        };
        return [rect('#stage'), rect('#chart'), document.querySelector('#time').value];
    }""")


def check_menu(page, name, activate=None):
    before = geometry(page)
    (activate or page.click)(f"#{name}-options")
    menu = page.locator(f"#{name}-menu:popover-open")
    expect(menu).to_be_visible()
    assert menu.evaluate("""el => {
        const r = el.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
            && el.scrollWidth <= el.clientWidth + 1
            && el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
    }"""), (page.url, name, menu.bounding_box())
    assert geometry(page) == before, (page.url, name, before, geometry(page))
    page.keyboard.press("Escape")
    expect(menu).to_be_hidden()
    assert geometry(page) == before, (page.url, name, "after Escape")


def check_panel(page, edge):
    panel = page.locator(".column")
    expect(page.locator("h1")).to_be_visible()
    expect(page.locator("#line")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url
    if edge == "hidden":
        expect(panel).to_be_hidden()
        expect(page.locator("#show-panel")).to_be_visible()
        return
    expect(panel).to_be_visible()
    expect(page.locator("#show-panel")).to_be_hidden()
    box = panel.bounding_box()
    stage = page.locator(".stage").bounding_box()
    if edge == "left":
        assert box["x"] + box["width"] <= stage["x"] + 1, (page.url, box, stage)
    elif edge == "right":
        assert stage["x"] + stage["width"] <= box["x"] + 1, (page.url, box, stage)
    else:
        assert box["y"] >= stage["y"] + stage["height"] - 1, (page.url, box, stage)


def check_picker(page, lab):
    picker = page.locator("#lab-picker")
    expect(picker).to_be_visible()
    expect(picker).to_have_value("brayton" if lab == "combustion" else lab)
    if lab in ("brayton", "combustion"):
        expect(page.locator("#burner-panel")).to_have_attribute(
            "aria-pressed", "true" if lab == "combustion" else "false")


def check_gallery(page, touch=False):
    page.goto(ADDRESS + "#carnot?t=1.5&hot=800&plot=ts")
    activate = page.tap if touch else page.click
    button = page.locator("#gallery-open")
    gallery = page.locator("#gallery")
    current = gallery.locator('a[aria-current="page"]')

    def invoke(control):
        if touch:
            control.tap()
        else:
            control.press("Enter")

    check_picker(page, "carnot")
    expect(page.locator('#lab-picker option[value="combustion"]')).to_have_count(0)
    # Move beyond the initial URL so reloading it would lose this frame.
    activate("#next")
    frame = page.input_value("#time")
    assert float(frame) > 1.5
    url = page.url
    invoke(button)
    expect(gallery).to_be_visible()
    expect(current).to_have_attribute("data-lab", "carnot")
    assert gallery.evaluate("""el => el.contains(document.activeElement)
        && el.scrollWidth <= el.clientWidth + 1
        && el.getBoundingClientRect().width <= innerWidth"""), page.viewport_size
    links = gallery.locator("a[data-lab]")
    expect(links).to_have_count(len(LABS))
    assert links.evaluate_all("""links => links.every(link => {
        const svg = link.querySelector('svg');
        return link.innerText.trim() && svg && svg.childElementCount && svg.getBoundingClientRect().width;
    })""")
    engines = page.locator('#lab-picker optgroup[label="Engines"] option')
    visible = gallery.locator("a[data-lab]:visible")
    activate('#gallery-filters button[value="engines"]')
    expected = set(engines.evaluate_all("options => options.map(o => o.value)")) | {"combustion"}
    assert set(visible.evaluate_all("cards => cards.map(a => a.dataset.lab)")) == expected
    activate('#gallery-filters button[value="all"]')
    expect(visible).to_have_count(len(LABS))
    page.keyboard.press("Escape")
    expect(gallery).to_be_hidden()
    expect(button).to_be_focused()
    activate("#gallery-open")
    invoke(current)
    expect(gallery).to_be_hidden()
    expect(button).to_be_focused()
    assert page.url == url and page.input_value("#time") == frame
    expect(page.locator("#hot")).to_have_value("800")
    expect(page.locator("#switch")).to_have_attribute("aria-pressed", "true")

    # Toggling the detail within Brayton keeps the URL, but changes the active card.
    page.select_option("#lab-picker", "brayton")
    activate("#burner-panel")
    check_picker(page, "combustion")
    active = "combustion"
    for lab in (("phases", "combustion") if touch else LABS):
        activate("#gallery-open")
        expect(current).to_have_attribute("data-lab", active)
        activate(f'#gallery a[data-lab="{lab}"]')
        expect(gallery).to_be_hidden()
        check_picker(page, lab)
        assert urlsplit(page.url).fragment.partition("?")[0] == lab, page.url
        active = lab
    activate("#gallery-open")
    expect(current).to_have_attribute("data-lab", active)
    activate("#gallery-close")
    expect(gallery).to_be_hidden()
    expect(button).to_be_focused()


def check_layouts(page):
    # Academic is a look of the same layout, so the panel stays at the left.
    for layout, look in (("workbench", "modern"), ("plain", "academic")):
        for lab in LABS:
            page.goto(f"{ADDRESS}#{lab}?layout={layout}&panel=auto&motion=off&play=off")
            check_picker(page, lab)
            expect(page.locator("html")).to_have_attribute("data-look", look)
            expect(page.locator("html")).to_have_attribute("data-panel", "auto")
            check_panel(page, "left")
            for drawing in ("#stage", "#chart"):
                expect(page.locator(drawing)).to_be_visible()
                assert page.locator(drawing + " > *").count(), (page.url, drawing)
            # A lab may draw once more just after it opens, which is no fault of
            # the menus. Watch them only after the drawings have been still for a while.
            page.evaluate("""() => new Promise(still => {
                let timer;
                const seen = new MutationObserver(() => wait());
                const wait = () => { clearTimeout(timer); timer = setTimeout(() => { seen.disconnect(); still(); }, 250); };
                for (const svg of document.querySelectorAll('#stage, #chart'))
                    seen.observe(svg, {subtree:true, childList:true, attributes:true, characterData:true});
                wait();
            })""")
            # A temporary resize or redraw can be missed by before/after
            # rectangles. Start counting after the initial size notification.
            page.evaluate("""() => new Promise(ready => {
                const drawings = document.querySelectorAll('#stage, #chart');
                const changes = {resizes: 0, redraws: 0};
                const mutations = new MutationObserver(() => changes.redraws++);
                const sizes = new ResizeObserver(() => {
                    if (window.stopWatching) {
                        changes.resizes++;
                        return;
                    }
                    for (const svg of drawings)
                        mutations.observe(svg, {subtree:true, childList:true, attributes:true, characterData:true});
                    window.stopWatching = () => {
                        mutations.disconnect();
                        sizes.disconnect();
                        delete window.stopWatching;
                        return changes;
                    };
                    ready();
                });
                for (const svg of drawings) sizes.observe(svg);
            })""")
            for name in ("view", "export"):
                check_menu(page, name)
            changes = page.evaluate("""() => new Promise(resolve =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.stopWatching()))))""")
            assert changes == {"resizes": 0, "redraws": 0}, (page.url, changes)


def choose(page, name, value):
    if not page.is_visible("#view-menu"):
        page.click("#view-options")
    radio = page.locator(f'#view-menu input[name="{name}"][value="{value}"]')
    radio.check()
    expect(radio).to_be_checked()


def check_keyboard(page):
    page.goto(ADDRESS + "#carnot?t=1.5&hot=800&plot=ts")
    check_panel(page, "left")
    for name in ("view", "export"):
        button = page.locator(f"#{name}-options")
        menu = page.locator(f"#{name}-menu")
        button.press("Enter")
        expect(menu).to_be_visible()
        if button.evaluate("el => el === document.activeElement"):
            page.keyboard.press("Tab")
        assert menu.evaluate("el => el.contains(document.activeElement)"), name
        page.keyboard.press("Escape")
        expect(button).to_be_focused()
        expect(menu).to_be_hidden()
    page.click("#view-options")
    page.click("#export-options")
    expect(page.locator("#view-menu")).to_be_hidden()
    expect(page.locator("#export-menu")).to_be_visible()
    page.mouse.click(2, 2)
    expect(page.locator("#export-menu")).to_be_hidden()
    page.press("#view-options", "Space")
    page.press('input[name="layout"][value="workbench"]', "ArrowRight")
    expect(page.locator('input[name="layout"][value="plain"]')).to_be_checked()
    page.press("#view-done", "Enter")
    expect(page.locator("#view-menu")).to_be_hidden()
    check_panel(page, "left")
    assert page.input_value("#time") == "1.5"


def check_settings(page):
    root = page.locator("html")
    entries = page.evaluate("history.length")
    for layout in ("plain", "workbench"):
        choose(page, "layout", layout)
        for panel in ("left", "right", "auto"):
            choose(page, "panel", panel)
            expect(root).to_have_attribute("data-panel", panel)
            check_panel(page, "left" if panel == "auto" else panel)
            choose(page, "panel", "hidden")
            page.keyboard.press("Escape")
            check_panel(page, "hidden")
            page.click("#show-panel")
            check_panel(page, "left" if panel == "auto" else panel)
    choose(page, "panel", "right")
    page.emulate_media(color_scheme="light")
    choose(page, "theme", "system")
    expect(root).to_have_attribute("data-theme", "light")
    page.emulate_media(color_scheme="dark")
    expect(root).to_have_attribute("data-theme", "dark")
    for theme in ("light", "dark", "contrast"):
        choose(page, "theme", theme)
        expect(root).to_have_attribute("data-theme", "light" if theme == "light" else "dark")
        expect(root).to_have_attribute("data-contrast", str(theme == "contrast").lower())
    for canvas in ("dark", "match", "light"):
        page.select_option("#canvas-mode", canvas)
        assert settings(page.url)["canvas"] == canvas
        for drawing in ("#stage", "#chart"):
            svg = page.locator(drawing)
            expect(svg).to_have_attribute("data-theme", "dark" if canvas == "match" else canvas)
            expect(svg).to_have_attribute("data-contrast", str(canvas == "match").lower())
    page.check("#large-text")
    expect(root).to_have_attribute("data-large-text", "true")
    page.keyboard.press("Escape")
    assert page.evaluate("history.length") == entries
    assert page.input_value("#time") == "1.5"
    view = dict(layout="workbench", theme="contrast", panel="right", canvas="light", largeText="1")
    assert view.items() <= settings(page.url).items(), page.url
    page.click("#export-options")
    page.click("#share-settings")
    field = page.locator("#settings-url")
    expect(field).to_be_visible()
    assert field.evaluate("el => el.readOnly")
    # A fresh link keeps appearance and changed controls, omitting frame and plot.
    fresh = field.input_value()
    assert fresh.startswith(ADDRESS + "#carnot?")
    assert settings(fresh) == {**view, "hot": "800"}, fresh
    page.click("#share")
    url = page.input_value("dialog article input")
    expected = {**view, "hot": "800", "t": "1.5", "plot": "ts"}
    assert expected.items() <= settings(url).items(), url
    page.keyboard.press("Escape")
    page.goto(fresh)
    expect(page.locator("#time")).to_have_value("0")
    expect(page.locator("#hot")).to_have_value("800")
    expect(page.locator("#switch")).to_have_attribute("aria-pressed", "false")
    # The long Carnot caption must fit between the two limits on small laptops.
    page.set_viewport_size({"width": 1024, "height": 740})
    labels = page.locator("#thermal-labels")
    expect(labels).to_be_visible()
    assert labels.evaluate("""el => [el, ...el.children].every(
        item => item.scrollWidth <= item.clientWidth + 1
    )"""), (page.url, labels.inner_text())
    page.set_viewport_size({"width": 1366, "height": 768})
    page.goto(url)
    page.reload()
    expect(root).to_have_attribute("data-contrast", "true")
    expect(root).to_have_attribute("data-large-text", "true")
    check_panel(page, "right")
    assert page.input_value("#time") == "1.5"
    expect(page.locator("#switch")).to_have_attribute("aria-pressed", "true")
    for action in ("#save-stage", "#save"):
        if not page.is_visible("#export-menu"):
            page.click("#export-options")
        with page.expect_download() as event:
            page.click(action)
        svg = ElementTree.parse(event.value.path()).getroot()
        assert svg.tag.endswith("svg") and svg.find(".//{*}path") is not None
    page.keyboard.press("Escape")
    # A hidden panel remembers its explicit placement even through a lab change.
    choose(page, "panel", "hidden")
    page.click("#view-done")
    page.select_option("#lab-picker", "brownian")
    expect(page.locator("#lab-picker")).to_have_attribute("data-group", "statistics")
    assert dict(panel="hidden", dock="right").items() <= settings(page.url).items(), page.url
    page.reload()
    check_panel(page, "hidden")
    page.press("#show-panel", "Enter")
    check_panel(page, "right")
    assert settings(page.url)["panel"] == "right"

    # Embedded pages keep the heading and usable controls without the toolbar.
    page.goto(ADDRESS + "#vortex?embed=1&panel=hidden&t=1")
    expect(page.locator("header")).to_be_hidden()
    expect(page.locator(".column h1")).to_be_visible()
    expect(page.locator("#controls")).to_be_visible()
    expect(page.locator("html")).to_have_attribute("data-large-text", "false")


def check_phone(page):
    page.goto(ADDRESS + "#ising?sampler=bath&compute=cpu&seed=42&t=31&layout=workbench")
    check_panel(page, "stack")
    for name in ("view", "export"):
        check_menu(page, name, page.tap)
    page.tap(".stat-plot[value=order]")
    expect(page.locator("#chart")).to_be_visible()
    check_menu(page, "view", page.tap)
    choose(page, "panel", "hidden")
    page.keyboard.press("Escape")
    check_panel(page, "hidden")
    page.tap("#show-panel")
    check_panel(page, "stack")
    assert page.input_value("#time") == "31"
    page.set_viewport_size({"width": 320, "height": 568})
    for name in ("view", "export"):
        check_menu(page, name, page.tap)
    check_gallery(page, touch=True)
    page.set_viewport_size({"width": 390, "height": 844})
    check_gallery(page, touch=True)


def main():
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        gallery = offline_page(browser, errors)
        check_gallery(gallery)
        check_layouts(gallery)
        gallery.close()
        desktop = offline_page(browser, errors)
        check_keyboard(desktop)
        check_settings(desktop)
        desktop.close()
        check_phone(offline_page(browser, errors, phone=True))
        browser.close()
    assert not errors, errors
    print(f"Checked {len(LABS)} gallery links, both layouts, menus, keyboard, sharing and phone controls.")


if __name__ == "__main__":
    main()
