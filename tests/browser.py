"""Optional browser checks. Supply only dist/index.html to a network-isolated Chromium."""
import re
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path

from playwright.sync_api import sync_playwright

bundle = Path(__file__).resolve().parents[1] / "dist" / "index.html"
address = "http://localhost/thermokit/"
errors = []
statistics = ("entropy", "mixing", "boltzmann", "brownian", "ising", "lattice", "quantum", "radiation", "phases", "feedback", "bosons")


def serve(route):
    if route.request.url == address:
        route.fulfill(path=bundle, content_type="text/html; charset=utf-8")
    else:
        errors.append(route.request.url)
        route.abort()


def wait_for_lab(page, name):
    group = "statistics" if name in statistics else "gas" if name in ["ideal-gas", "temperature", "first-law"] else "engines"
    label = {"gas": "Gas", "engines": "Engines", "statistics": "Stats"}[group]
    page.wait_for_selector(
        f'#lab-picker[data-group="{group}"] optgroup[label="{label}"] option[value="{name}"]:checked',
        state="attached")
    assert page.input_value("#lab-picker") == name


def select_lab(page, name):
    previous = page.input_value("#lab-picker")
    title = page.title()
    page.select_option("#lab-picker", name)
    if previous != name:
        # The native select changes before the hashchange handler renders the lab.
        page.wait_for_function("old => document.title !== old", arg=title)
    wait_for_lab(page, name)


def set_theme(page, theme):
    page.click("#view-options")
    page.check(f'input[name="theme"][value="{theme}"]')
    page.click("#view-done")
    assert page.get_attribute("html", "data-theme") == ("dark" if theme == "contrast" else theme)
    assert (page.get_attribute("html", "data-contrast") == "true") == (theme == "contrast")


def check_menu(page, name):
    menu = page.locator(f"#{name}-menu")
    menu.wait_for(state="visible")
    assert menu.evaluate("""el => {
        const r = el.getBoundingClientRect()
        return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
            && el.scrollWidth <= el.clientWidth
    }"""), (name, page.viewport_size)


def export_action(page, selector, mobile=False):
    activate = page.tap if mobile else page.click
    activate("#export-options")
    activate("#export-menu " + selector)
    page.wait_for_selector("#export-menu", state="hidden")


def toggle_projection(page):
    mode = "iso" if page.get_attribute("#stage", "data-view") == "flat" else "flat"
    page.click(f'#projection [value="{mode}"]')


def check_temperature(page, address, phone=False):
    """Two bodies, a link, a thermometer, heat by hand and moving atoms."""
    press = page.tap if phone else page.click
    def kelvins():
        return [float(t) for t in re.findall(r"([0-9.]+) K", page.inner_text("#readings"))[:2]]
    def place():
        # On the page, not in the window: a small window scrolls to what is pressed.
        return page.eval_on_selector("#stage", "e => { const r = e.getBoundingClientRect(); return [r.x+scrollX,r.y+scrollY,r.width,r.height].map(Math.round) }")
    def jump(t):
        page.fill("#moment", str(t))
        page.press("#moment", "Enter")
    page.goto("about:blank")
    # A link from before the lab had a clock: half of the heat has passed.
    page.goto(address+"#temperature?depth=3d&rotate=on&yaw=40&t=0.5")
    page.wait_for_selector("#stage .contact-cell")
    assert kelvins() == [500, 350] and "Take apart" in page.inner_text("#stat-actions")
    press('#stat-dim button[value="2"]')
    assert page.get_attribute("#stage", "data-view") == "flat" and page.is_hidden("#rotate")
    press('#stat-dim button[value="3"]')
    press("#reset")
    assert kelvins() == [600, 300] and page.is_visible("#first-hint")
    # Both pictures are in sight, also on a phone, and nothing is wider than the window.
    for plot in ("slope", "equilibrium", "atoms", "packet", "one", "back", "time"):
        before = place()
        press(f'.stat-plot[value="{plot}"]')
        assert page.locator("#equation svg.contact-tex path").count() > 10
        assert page.is_visible("#stage") and page.is_visible("#chart")
        assert place() == before, (plot, before, place())
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), plot
    press("#stat-actions button")
    assert page.is_hidden("#first-hint")
    page.wait_for_function("Number(document.querySelector('#time').value)>0.3")
    press("#play")
    jump(10)
    # 300 K times exp(-10/10.37) is left.
    a, b = kelvins()
    assert abs(a-b-114.3) < .2 and abs(a+2*b-1200) < .3
    # A torch in the hand warms what it is held to, for as long as it is pressed, and dry ice cools it.
    def spot(x, y):
        return page.eval_on_selector("#stage", "(s, p) => { s.scrollIntoView({block:'center'}); const q = new DOMPoint(...p).matrixTransform(s.getScreenCTM()); return [q.x,q.y] }", [x, y])
    for tool, way in (("torch", 1), ("ice", -1)):
        press(f"#tool-{tool}")
        assert page.get_attribute(f"#tool-{tool}", "aria-pressed") == "true"
        before = kelvins()[1]
        if phone:
            page.locator(f"#tool-{tool}").press("b", delay=500)
        else:
            page.mouse.move(*spot(395, 150))
            page.mouse.down()
            page.wait_for_timeout(500)
            page.mouse.up()
        press("#play")
        assert (kelvins()[1]-before)*way > 2, (tool, before, kelvins())
    assert "turned to gas" in page.inner_text("#energy") and page.get_attribute("#tool-torch", "aria-pressed") == "false"
    page.keyboard.press("Escape")
    assert page.get_attribute("#tool-ice", "aria-pressed") == "false" and page.locator("#stage .hand-tools").count() == 0
    # The link in the picture does the same as the button.
    page.locator("#stage .link").scroll_into_view_if_needed()
    box = page.locator("#stage .link").bounding_box()
    (page.touchscreen.tap if phone else page.mouse.click)(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
    assert "Connect" in page.inner_text("#stat-actions")
    assert page.locator("#stage .probe").count() == 0 and page.is_hidden("#stat-probe")
    # Two bodies that nobody has measured: measure, guess, and see.
    press('#stat-show button[value="hidden"]')
    assert page.is_hidden("#stat-ta") and "?" in page.inner_text("#readings")
    if not phone:
        # Carry the thermometer into A.
        probe, cell = (page.locator(f"#stage {s}").first.bounding_box() for s in (".probe", ".contact-cell"))
        page.mouse.move(probe["x"]+probe["width"]/2, probe["y"]+probe["height"]/2)
        page.mouse.down()
        page.mouse.move(cell["x"]+cell["width"]/2, cell["y"]+cell["height"]/2, steps=4)
        page.mouse.up()
        assert page.get_attribute('#stat-probe button[value="a"]', "aria-pressed") == "true"
    for body in "AB":
        page.locator("#stat-actions button", has_text=f"Measure {body}").click()
        page.wait_for_function("b => document.querySelector('#stage').textContent.split('Measured').length > b", arg="AB".index(body)+1, timeout=20000)
    assert page.locator("#stat-actions button").count() == 3
    press("#stat-actions button:nth-child(2)")
    assert re.match("Right|Not this time", page.inner_text("#caption"))
    press("#stat-actions button:first-child")
    assert page.is_visible("#stat-ta") and "?" not in page.inner_text("#readings") and page.locator("#stage .probe").count() == 0
    # No law for heat, only collisions. It needs single atoms.
    press('#stat-presets button:first-child')
    press('#stat-mb button[value="copper"]')
    assert page.is_disabled('#stat-how button[value="atoms"]')
    press('#stat-mb button[value="argon"]')
    press('#stat-how button[value="atoms"]')
    press("#stat-actions button")
    page.wait_for_function("Number(document.querySelector('#time').value)>2", timeout=20000)
    press("#play")
    assert page.locator("#stage circle").count() == 30+60+36 and "In the wall" in page.text_content("#readings")
    # One atom can be followed, and the plots on chances have settings of their own.
    press('.stat-plot[value="one"]')
    press('#stat-one button[value="wall"]')
    assert page.locator("#stage .watched").count() == 1 and page.is_hidden("#stat-hits")
    press('.stat-plot[value="back"]')
    press('#stat-hits button[value="1000"]')
    assert "1 in 10" in page.text_content("#chart") or "Equally" in page.text_content("#chart")
    press('.stat-plot[value="time"]')
    assert page.is_hidden("#stat-hits") and page.is_hidden("#stat-one")
    # A link keeps all of it.
    kept = kelvins()
    export_action(page, "#share", mobile=phone)
    link = page.input_value("article input")
    page.keyboard.press("Escape")
    page.goto("about:blank")
    page.goto(link)
    page.wait_for_selector("#stage circle")
    assert all(abs(x-y) < .2 for x, y in zip(kelvins(), kept)), (kelvins(), kept)
    press("#guide")
    assert "zeroth law" in page.inner_text("article") and page.locator("article .contact-tex").count() == 9
    press("#close")
    press("#reset")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    # Spins that are all flipped are hotter than anything.
    press("#stat-presets button:last-child")
    press("#tool-pulse-b")
    assert "−300.0 K" in page.text_content("#stage")
    def spins_down():
        return int(re.search(r"(\d+) of 60 spins down", page.text_content("#stage")).group(1))
    seen = {spins_down()}
    for _ in range(12):
        page.wait_for_timeout(150)
        seen.add(spins_down())
    assert min(seen) > 40 and len(seen) > 1, seen
    press("#stat-actions button")
    joined = float(page.input_value("#time"))
    page.wait_for_function("from => Number(document.querySelector('#time').value)>from+1", arg=joined)
    press("#play")
    assert float(re.search(r"([0-9.]+) K", page.inner_text("#readings")).group(1)) > 602
    press("#stat-presets button:first-child")
    assert page.locator("#tool-pulse-b").count() == 0
    # Whatever lab comes next, the torch stays here.
    press("#tool-torch")


def check_first_law(page, address):
    """ΔU = Q − W on the cylinder, in the equation and in the panel, and a path by hand."""
    def joules(text):
        return [float(n.replace("−", "-")) for n in re.findall(r"(−?[0-9.]+) J", text)]

    before = page.viewport_size
    page.set_viewport_size({"width": 1366, "height": 768})
    page.goto(address + "#first-law?t=2")
    page.wait_for_selector(".energy-bands")
    assert page.text_content("#equation") == "ΔU = Q − W"
    assert page.text_content("#substitution") == "11224.5 J = 16213.2 J − 4988.7 J"
    assert "nRT" in page.text_content("#state-law")
    assert page.locator("#time").bounding_box()["width"] > 120, "the slider keeps its room beside the speeds"
    for view in ("flat", "iso", "3d"):
        page.click(f'#projection [value="{view}"]')
        for band in (".band-heat", ".band-work", ".band-stored"):
            assert page.is_visible("#stage " + band), (view, band)
    page.click('#projection [value="iso"]')
    for t in ("0.5", "1", "1.4", "2"):
        page.fill("#time", t)
        u, q, w = joules(page.text_content("#substitution"))
        assert [q, w, u] == joules(page.text_content("#energy")), t
        said = page.text_content("#heat-description")
        assert all(f"{x:.1f} joules" in said for x in (u, q, w) if x), said
    # The caption under the particle colour and the large numbers stay put while the values change.
    places, numbers = set(), set()
    for t in (0, .03, .31, .77, 1, 1.4, 1.83, 2):
        page.fill("#time", str(t))
        places.add(page.evaluate("""() => [...document.querySelectorAll(
            '#thermal-labels>*,#thermal-labels span span,#colour-control output,#colour-control output span,#substitution>*,#state-law>*')]
            .map(el => { const box = el.getBoundingClientRect(); return [box.left, box.right].map(x => x.toFixed(2)).join(); }).join(' ')"""))
        numbers.add(page.inner_text("#thermal-labels"))
    assert len(places) == 1 and len(numbers) > 4, (places, numbers)
    # Every choice is a row of buttons, and what is pointed at explains itself.
    assert page.locator("#controls select").count() == 0
    for name in ("route", "pressure", "startT", "model"):
        # Scrolling to a setting hides the explanation of the last one.
        page.locator(f'[data-help="{name}"]').scroll_into_view_if_needed()
        page.mouse.move(5, 400)
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        page.hover(f'[data-help="{name}"]')
        page.wait_for_selector("#tip", state="visible")
    page.mouse.move(5, 400)
    page.click('#labels input[value="other"]')
    assert page.locator("#stage .other-path").count() == 0
    page.click('#labels input[value="other"]')
    page.click("#energy-view")
    box = page.locator("#chart").bounding_box()
    page.mouse.move(box["x"] + box["width"]*.5, box["y"] + box["height"]*.5)
    assert page.is_visible("#chart .cursor")
    with page.expect_download() as event:
        export_action(page, "#save-csv")
    assert "dU" in event.value.path().read_text(encoding="utf-8").splitlines()[0]

    # Insulated piston, then heat with the piston locked, up to the goal.
    page.click('#route [value="hand"]')
    page.click("#plot-view")
    assert page.is_visible("#hand-hint") and page.is_visible("#chart .goal") and page.is_disabled("#play")
    grip = page.locator("#piston circle").bounding_box()
    x, y = grip["x"] + grip["width"]/2, grip["y"] + grip["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 15, steps=4)
    page.mouse.move(x, y - 400, steps=4)
    page.mouse.up()
    u, q, w = joules(page.text_content("#substitution"))
    assert q == 0 and w > 0 and u == -w and page.is_hidden("#hand-hint")
    page.click("#add-heat")
    assert joules(page.text_content("#substitution"))[1] > 0 and "Added" in page.inner_text("#transfer")
    size = page.inner_text("#state dl")
    page.focus("#stage")
    page.keyboard.press("ArrowDown")
    assert page.inner_text("#state dl") != size, "the arrow keys move the piston"
    page.click('#heating [value="free"]')
    page.click("#remove-heat")
    assert page.get_attribute("#time", "max") == "4"
    export_action(page, "#share")
    link = page.input_value("article input")
    page.keyboard.press("Escape")
    balance = page.inner_text("#energy")
    page.click("#reset")
    assert page.is_disabled("#play")
    page.goto(link)
    page.wait_for_selector("#chart .goal")
    assert page.inner_text("#energy") == balance
    page.goto(address + "#first-law?route=hand&steps=v24,t1200")
    page.wait_for_selector("#chart .goal")
    assert "You are there" in page.inner_text("#caption")
    assert joules(page.text_content("#substitution"))[0] == 11224.5
    # The reference colours set a temperature, which a path by hand gets from its steps.
    page.click('#colour [value="blackbody"]')
    assert page.is_visible("#blackbody-key") and page.is_hidden("#references")
    page.click('#route [value="heat"]')
    assert page.is_visible("#references")
    # A loop: back at the start the heat that stayed is the work.
    page.goto(address + "#first-law?route=hand&goal=loop&steps=t1200,v24,t500,v12,t300")
    page.wait_for_selector("#chart .goal")
    assert joules(page.text_content("#substitution")) == [0, 1875.1, 1875.1] and "became work" in page.inner_text("#caption")
    assert "16.7%" in page.inner_text("#compare") and "75.0%" in page.inner_text("#compare")
    assert page.is_hidden("#pressure") and page.is_hidden("#lighter")
    # The weights on a free piston, all at once and then grain by grain.
    page.goto(address + "#first-law?route=hand&heating=free")
    page.wait_for_selector("#stage .load")
    page.click("#lighter")
    assert joules(page.text_content("#substitution")) == [-748.3, 0, 748.3]
    assert "906.0 J grain by grain" in page.inner_text("#caption") and page.locator("#chart .spared").count() == 1
    assert page.is_disabled("#lighter"), "no room for another half"
    page.click("#previous")
    page.click('#load [value="grains"]')
    page.click("#lighter")
    assert joules(page.text_content("#substitution")) == [-906.0, 0, 906.0]
    assert "748.3 J all at once" in page.inner_text("#caption") and page.get_attribute("#time", "max") == "1"
    # Between leaking walls the clock runs by itself, until the gas is as warm as the room.
    page.goto(address + "#first-law?route=hand&walls=leaky")
    page.wait_for_selector("#chart .between")
    page.focus("#stage")
    for _ in range(6):
        page.keyboard.press("ArrowUp")
    cold = joules(page.text_content("#substitution"))[0]
    page.click('#pace [value="10"]')
    page.wait_for_timeout(500)
    assert cold < joules(page.text_content("#substitution"))[0] <= 0
    page.wait_for_function("document.querySelector('#colour-control output').textContent.includes('300.0')", timeout=15000)
    page.click('#walls [value="tight"]')
    assert page.is_hidden("#leak") and page.locator("#chart .between").count() == 0
    page.click('#pace [value="1"]')
    # Ten times as fast as usual, a path takes less than a second.
    page.goto(address + "#first-law")
    page.click('#pace [value="10"]')
    page.click("#play")  # this page asks for less movement, so nothing plays by itself
    page.wait_for_function("document.querySelector('#time').value === '2'", timeout=3000)
    page.click('#pace [value="1"]')
    page.set_viewport_size(before)


def check_apparatus(page):
    path = page.locator("#stage .orbit-model path").first.get_attribute("d")
    with page.expect_download() as event:
        export_action(page, "#save-stage")
    assert event.value.suggested_filename.endswith("-apparatus.svg")
    svg = ET.parse(event.value.path())
    assert "var(" not in ET.tostring(svg.getroot(), encoding="unicode")
    assert svg.find('.//{*}g[@class="orbit-model"]/{*}desc') is not None
    assert path in [el.get("d") for el in svg.iter("{http://www.w3.org/2000/svg}path")]
    if page.locator("#particles").count():
        assert svg.find('.//{*}g[@id="particles"]//{*}circle') is not None


def quarter_turn(page):
    return page.eval_on_selector(".wheel-handle", """el => {
        const wheel = el.ownerSVGElement.querySelector(".wheel-plane")
        const pts = wheel ? Array.from({length:10}, (_,i) =>
          [60*Math.cos(i*Math.PI/18),60*Math.sin(i*Math.PI/18)]) :
          el.getAttribute('d').slice(1).split('L').slice(-10).reverse().map(pair=>pair.split(' ').map(Number))
        const m = (wheel || el).getScreenCTM()
        return pts.map(([x,y]) => {
            const p = new DOMPoint(x,y).matrixTransform(m)
            return [p.x,p.y]
        })
    }""")


def chamber_colours(page):
    return page.eval_on_selector("#stage", """stage => {
        const swatch = document.createElementNS(stage.namespaceURI, "g");
        stage.append(swatch);
        const parts = [["#piston .piston-face", "ink"], ["#particles circle", "particle"], [".gas-space", "well"]];
        const colours = parts.map(([selector, token]) => {
            swatch.style.fill = `var(--${token})`;
            const fill = getComputedStyle(stage.querySelector(selector)).fill;
            if (fill !== getComputedStyle(swatch).fill) throw Error(`${selector} should use --${token}, got ${fill}`);
            return fill;
        });
        swatch.remove();
        return colours;
    }""")


def check_pause(browser, mobile=False):
    """Hold the pointer over the icon while several frames are drawn."""
    size = {"width": 390, "height": 844} if mobile else {"width": 1280, "height": 720}
    page = browser.new_page(viewport=size, is_mobile=mobile, has_touch=mobile, offline=True)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.set_default_timeout(4000)
    page.goto(address + "#lattice?pace=60&compute=cpu")
    page.wait_for_function("Number(document.querySelector('#time').value) > 2")
    icon = page.eval_on_selector("#play svg", """s => {
        const {x,y,width,height} = s.getBoundingClientRect()
        return {x:x+width/2, y:y+height/2}
    }""")
    if mobile:
        client = page.context.new_cdp_session(page)
        client.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[icon]})
    else:
        page.mouse.move(**icon)
        page.mouse.down()
    page.wait_for_function("n => +document.querySelector('#time').value >= n+3",
                           arg=float(page.input_value("#time")))
    if mobile:
        client.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
    else:
        page.mouse.up()
    assert page.inner_text("#play") == "Play"
    def snapshot():
        return (page.input_value("#time"), page.inner_html("#stage"), page.inner_html("#chart"))
    paused = snapshot()
    page.wait_for_timeout(220)
    assert snapshot() == paused
    page.click("#resample")
    assert page.inner_text("#play") == "Play" and page.input_value("#time") == "0"
    page.press("#play", "Space")
    page.wait_for_function("+document.querySelector('#time').value > 1")
    if not mobile:
        # A separate Pause press while the brush holds the grid must win
        # over any remembered playback state when the pointer is released.
        grid = page.evaluate("document.querySelector('.lattice-grid').getBoundingClientRect().toJSON()")
        page.mouse.move(grid["x"] + grid["width"]/2, grid["y"] + grid["height"]/2)
        page.mouse.down()
        assert page.inner_text("#play") == "Pause" and page.input_value("#time") == "0"
        page.press("#play", "Space")
        page.mouse.up()
        page.wait_for_timeout(200)
        assert page.inner_text("#play") == "Play" and page.input_value("#time") == "0"
    page.close()


def check_layout(browser):
    page = browser.new_page(offline=True, reduced_motion="reduce", has_touch=True)
    page.route("**/*", serve)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(address)
    for width,height in [(320,781), (390,844), (1024,768), (1280,720), (1366,620)]:
        page.set_viewport_size(dict(width=width,height=height))
        for lab in ["lattice","boltzmann","first-law","carnot?model=virial"]:
            page.goto(address+"#"+lab)
            wait_for_lab(page, lab.split("?")[0])
            page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            if width == 1280 or height == 620:
                assert page.locator("#chart").bounding_box()["height"] >= 200, lab
            if width <= 390 and lab == "lattice":
                assert page.locator("#time").bounding_box()["width"] >= 126
                for key in ("#time", "#previous", "#next", "#moment"):
                    assert page.locator(key).bounding_box()["height"] >= 36
                assert page.eval_on_selector("#stat-size [aria-pressed=true]", """el =>
                    getComputedStyle(el).backgroundColor !== getComputedStyle(el.previousElementSibling).backgroundColor""")
            if lab.startswith("carnot") and width == 390:
                positions = []
                for t in ["0", "1.456", "2.45", "3"]:
                    page.fill("#time",t)
                    positions.append(page.locator("#play").bounding_box()["y"])
                assert max(positions)-min(positions) < 1, positions
            # Return from the footer as a keyboard user would. Focused
            # controls must clear the header and any pinned apparatus.
            page.focus("#credits")
            assert page.eval_on_selector("#controls input[type=range]:not(:disabled):visible", """el => {
                el.scrollIntoView({block:"nearest"})
                const stage=document.querySelector(".stage")
                const edge = innerWidth < 1000 && getComputedStyle(stage).position==="sticky"
                    ? stage : document.querySelector("header")
                return el.getBoundingClientRect().top >= edge.getBoundingClientRect().bottom
            }"""), (width, lab)
        if width <= 390:
            # Both menus must stay on screen even when the View trigger
            # leaves room to its right for Export.
            page.tap("#view-options")
            check_menu(page, "view")
            page.tap("#large-text")
            assert page.get_attribute("html", "data-large-text") == "true"
            check_menu(page, "view")
            page.tap("#view-done")
            assert page.evaluate("document.body.scrollWidth <= innerWidth")
            page.tap("#export-options")
            check_menu(page, "export")
            page.tap("#export-done")
            page.tap("#view-options")
            page.tap("#large-text")
            page.tap("#view-done")
            assert page.get_attribute("html", "data-large-text") == "false"
    page.close()


def check_statistics(browser, mobile=False):
    device = {"width": 390, "height": 844} if mobile else {"width": 1322, "height": 930}
    page = browser.new_page(viewport=device, is_mobile=mobile, has_touch=mobile,
                            reduced_motion="reduce", offline=True)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.set_default_timeout(3500)
    page.goto(address)
    activate = page.tap if mobile else page.click
    def jump(position):
        page.fill("#moment", str(position))
        page.press("#moment", "Enter")
    for name in statistics:
        select_lab(page, name)
        assert page.is_visible("#stage") and page.is_hidden("#rotate")
        assert page.locator("#equation svg path").count() > 1
        assert page.evaluate("document.body.scrollWidth <= innerWidth")
        assert page.is_visible("#timeline") == (name not in ("radiation", "phases", "feedback"))
        assert page.is_hidden("#loop")
        assert page.is_visible("#record-bar") == page.is_visible("#timeline")
        if page.is_visible("#timeline"):
            activate("#resample")
            activate("#next")
            assert float(page.input_value("#time")) > 0
            activate("#previous")
            assert float(page.input_value("#time")) == 0
        for button in page.locator(".stat-plot").all():
            button.tap() if mobile else button.click()
            assert button.get_attribute("aria-pressed") == "true" and page.is_visible("#chart")
            assert page.locator("#chart path").count() > 1
        if mobile:
            activate("#chamber-view")
        if name == "brownian":
            jump("3")
            before = page.inner_text("#energy")
            activate("#stat-presets button:last-child")
            assert before == page.inner_text("#energy")
            page.fill("#stat-radius", "1")
            assert page.input_value("#time") == "3" and page.inner_text("#energy") != before
        elif name == "feedback":
            activate("#stat-presets button:first-child")
            for _ in range(20):
                right = "says 1" in page.get_attribute("#stage", "aria-label")
                activate("#stat-actions button:first-child" if right else "#stat-actions button:last-child")
            assert "20 / 20" in page.inner_text("#energy")
            assert page.locator("#stat-actions button").count() == 1
            if not mobile:
                page.hover("#stat-actions button")
                page.wait_for_timeout(300)
                assert page.eval_on_selector("#stat-actions button", "b => getComputedStyle(b).color !== getComputedStyle(b).backgroundColor")
            activate("#stat-actions button")
            assert "Wiping cost" in page.get_attribute("#stage", "aria-label")
            activate("#stat-actions button")
            assert "Atom 1 of 20" in page.get_attribute("#stage", "aria-label")
            activate("#stat-presets button:last-child")
            assert "?" in page.inner_text("#readings") and page.is_disabled("#stat-error")
        elif name == "bosons":
            jump("6")
            before = page.get_attribute("#stage", "aria-label").split(", at")[0]
            activate("#stat-presets button:last-child")
            assert page.get_attribute("#stage", "aria-label").startswith(before)
            assert "6.6%" in page.inner_text("#energy")
            activate('#stat-other button[value="sealed"]')
            assert page.is_visible("#stat-q") and "sealed" in page.get_attribute("#stage", "aria-label")
            activate("#stat-actions button")
            page.wait_for_function("Number(document.querySelector('#time').value)>0")
            activate("#play")
        elif name == "mixing":
            # The partition stays in place until Play, unless a link asks otherwise.
            page.goto("about:blank")
            page.emulate_media(reduced_motion="no-preference")
            page.goto(address+"#mixing?seed=43")
            page.wait_for_timeout(300)
            assert page.inner_text("#play") == "Play" and page.input_value("#time") == "0"
            page.goto("about:blank")
            page.goto(address+"#mixing?seed=43&play=on")
            page.wait_for_function("Number(document.querySelector('#time').value)>0")
            # Each statistic has a plot, and a few particles come back to one side.
            page.goto("about:blank")
            page.goto(address+"#mixing?seed=43&count=5&mode=vacuum&pace=6&play=on")
            page.wait_for_function("Number(document.querySelector('#time').value)>60")
            for key in ["fluctuations", "maxwell", "boltzmann", "collisions", "diffusion", "recurrence"]:
                activate(f'.stat-plot[value="{key}"]')
                assert page.get_attribute(f'.stat-plot[value="{key}"]', "aria-pressed") == "true"
                assert page.locator("#chart path").count() > 3
            assert int(page.locator("#energy dd").first.inner_text().split(" ")[0]) > 0
            activate('.stat-plot[value="entropy"]')
            if mobile:
                activate("#chamber-view")
            # A new preparation is paused with its partition in place.
            activate('#stat-mode button[value="same"]')
            assert page.inner_text("#play") == "Play" and page.input_value("#time") == "0"
            page.fill("#stat-count","2000")
            page.press("#stat-count","Enter")
            assert page.is_visible("#cloud") and "2,000" in page.inner_text("#readings")
            activate('#stat-collide button[value="on"]')
            page.fill("#stat-attract","0.5")
            assert page.input_value("#stat-count") == "1000" and "Rust moves" in page.inner_text("#stat-compute-label")
            # Take everything to the left by hand, heat it, and put the tool down.
            activate("#next")
            activate('#touch [value="move"]')
            page.select_option("#touch-size","all")
            page.focus("#stage")
            left = lambda: int(page.locator("#stage text").first.text_content().split("·")[1].replace(",",""))
            before = left()
            for _ in range(8):
                page.press("#stage","ArrowLeft")
            assert left() > before
            activate('#touch [value="heat"]')
            page.focus("#stage")
            page.press("#stage","Enter")
            assert "Energy added by hand" in page.inner_text("#energy") and "by hand" in page.inner_text(".numbers p")
            activate('#touch [value="heat"]')
            assert page.locator('#touch [aria-pressed="true"]').count() == 0
            radius = lambda: float(page.locator("#stage circle").first.get_attribute("r"))
            page.fill("#stat-count","100")
            page.press("#stat-count","Enter")
            usual = radius()
            page.fill("#stat-size","2")
            assert abs(radius()/usual-2) < .02 and "filling 20%" in page.inner_text("#stat-size-hint")
            page.fill("#stat-size","1")
            activate('#stat-dim button[value="3"]')
            assert page.is_visible("#projection") and page.input_value("#stat-attract") == "0.5"
            page.fill("#stat-count","200")
            page.press("#stat-count","Enter")
            assert page.locator("#stage .solid-box circle").count() == 200
            # A mouse turns the box at once. A finger has to press Rotate first.
            if mobile:
                assert page.is_hidden("#orbit-tools")
                activate("#rotate")
            assert page.is_visible("#orbit-tools")
            pose = page.locator("#stage .solid-box path").first.get_attribute("d")
            page.focus("#stage")
            page.press("#stage","ArrowRight")
            assert page.locator("#stage .solid-box path").first.get_attribute("d") != pose
            activate("#recenter")
            assert page.locator("#stage .solid-box path").first.get_attribute("d") == pose
            activate('#projection [value="flat"]')
            assert page.locator("#stage .solid-box").count() == 0
            activate('#projection [value="iso"]')
            activate('#stat-dim button[value="2"]')
            assert page.is_hidden("#projection") and page.is_hidden("#orbit-tools")
            page.emulate_media(reduced_motion="reduce")
            assert "0.00 kB" in page.inner_text("#energy")
        elif name == "lattice":
            page.goto(address+"#lattice?seed=43&t=5.55")
            page.wait_for_function("document.querySelector('#time').value==='5'")
            activate("#previous")
            assert page.input_value("#time") == "4"
            assert "Vilas Winstein" in page.inner_text("#compare")
            def draw(svg, start, finish):
                page.eval_on_selector(svg, "s => s.scrollIntoView({block:'center'})")
                def project(pt):
                    return page.eval_on_selector(svg, """(s,p) => {
                        const q = new DOMPoint(...p).matrixTransform(s.getScreenCTM());
                        return [q.x,q.y];
                    }""", pt)
                if mobile:
                    session = page.context.new_cdp_session(page)
                    a, b = project(start), project(finish)
                    for i in range(6):
                        x, y = [a[j]+i*(b[j]-a[j])/5 for j in range(2)]
                        session.send("Input.dispatchTouchEvent", {
                            "type": "touchStart" if i == 0 else "touchMove",
                            "touchPoints": [{"x": x, "y": y}]})
                    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                    session.detach()
                else:
                    page.mouse.move(*project(start))
                    page.mouse.down()
                    # Five steps span the 15-cell diagonal at cell centres.
                    # A halfway point falls on a four-cell corner after scaling.
                    page.mouse.move(*project(finish), steps=5)
                    page.mouse.up()
            activate('#stat-start button[value="vapour"]')
            activate('#stat-size button[value="16"]')
            page.fill("#stat-radius", "0")
            draw("#stage", [21,21], [291,291])
            assert "6.3% occupied" in page.get_attribute("#stage", "aria-label")
            assert page.get_attribute("#stage","tabindex") == "0"
            page.focus("#stage")
            page.keyboard.press("ArrowRight")
            page.keyboard.press("Enter")
            assert "6.6% occupied" in page.get_attribute("#stage", "aria-label")
            activate('#stat-representation button[value="spins"]')
            assert "+1 spins" in page.inner_text("#device")
            activate('#stat-start button[value="vapour"]')
            assert "0.0% occupied" in page.get_attribute("#stage", "aria-label")
            activate('.stat-plot[value="phase"]')
            draw("#chart", [110,60], [284,149])
            assert page.input_value("#stat-mu") == "-2"
            assert abs(float(page.input_value("#stat-temp"))-.675) < .012
            if mobile:
                activate("#chamber-view")
            activate('#stat-presets button:nth-child(3)')
            draw("#stage", [118,120], [186,175])
            jump("17")
            before = page.inner_html("#stage")
            page.fill("#stat-mu", "-1.85")
            assert before == page.inner_html("#stage") and page.input_value("#time") == "0"
            jump("9")
        elif name == "entropy":
            jump("317")
            activate("#stat-presets button:first-child")
            assert page.input_value("#stat-n") == "3"
            jump("16")
        if not mobile:
            for selector in ["#save", "#save-stage"]:
                with page.expect_download() as event:
                    export_action(page, selector, mobile)
                root = ET.parse(event.value.path()).getroot()
                assert root.tag.endswith("svg") and "var(" not in ET.tostring(root, encoding="unicode")
        snapshot = [page.inner_html(s) for s in ("#stage", "#chart", "#energy")]
        export_action(page, "#share", mobile)
        url = page.input_value("article input")
        if name == "lattice":
            assert "grid=" in url and "origin=17" in url
        # A shake draws a new sample.
        assert ("seed=" if name == "bosons" else "seed=43") in url or page.is_hidden("#timeline")
        assert "seed=" not in url or page.is_visible("#timeline")
        activate("#close")
        page.goto(url)
        page.wait_for_function("document.querySelector('#lab-picker').value === location.hash.slice(1).split('?')[0]")
        page.wait_for_timeout(60)
        assert snapshot == [page.inner_html(s) for s in ("#stage", "#chart", "#energy")], name
        activate("#reset")
        activate("#guide")
        assert page.locator("article svg path").count() > 1
        activate("#close")

    page.goto(address+"#mixing?t=6.184012&plot=occupancy")
    page.wait_for_function("document.querySelector('#time').value==='6.18'")
    partial = page.inner_html("#stage")
    page.focus("#moment")
    page.keyboard.press("Tab")
    assert partial == page.inner_html("#stage")
    export_action(page, "#share", mobile)
    url = page.input_value("article input")
    activate("#close")
    page.goto(url)
    page.wait_for_timeout(100)
    assert partial == page.inner_html("#stage")
    select_lab(page, "phases")
    # Cross the old stop, rewind and share. The upper bound of the
    # recording stays fixed while the playhead moves backwards.
    for name, end, step in [("ising", 600, 1), ("mixing", 6, .02), ("quantum", 1999, 1)]:
        select_lab(page, name)
        jump(end + (1 if name == "quantum" else 0))
        assert float(page.input_value("#time")) == end
        activate("#play")
        page.wait_for_function("end => Number(document.querySelector('#time').max) > end", arg=end)
        activate("#play")
        assert page.inner_text("#play") == "Play"
        head = float(page.get_attribute("#time", "max"))
        start = float(page.get_attribute("#time", "min"))
        assert abs(head - start - end) < 1e-8
        assert page.is_enabled("#next")
        at_front = page.inner_html("#stage")
        page.fill("#time", f"{start:g}")
        assert page.is_disabled("#previous")
        assert page.inner_text("#live") == "Go live"
        assert float(page.get_attribute("#time", "max")) == head
        activate("#next")
        assert abs(float(page.input_value("#time")) - start - step) < 1e-8
        export_action(page, "#share", mobile)
        url = page.input_value("article input")
        assert "latest=" in url
        activate("#close")
        visible = page.inner_html("#stage")
        page.goto(url)
        page.wait_for_timeout(120)
        assert visible == page.inner_html("#stage")
        assert head == float(page.get_attribute("#time", "max"))
        page.fill("#time", f"{head:g}")
        if name != "mixing":  # The gas also moves between whole observations.
            assert page.inner_html("#stage") == at_front
        page.fill("#time", f"{start:g}")
        activate("#live")
        page.wait_for_function("end => Number(document.querySelector('#time').max) > end", arg=head)
        assert page.inner_text("#play") == "Pause"
        activate("#reset")
        assert page.input_value("#time") == page.get_attribute("#time", "min") == "0"
    select_lab(page, "phases")

    # A grab on the piston handle must not jump to the pointer's absolute volume.
    def point(x, y):
        return page.eval_on_selector("#stage", """(s, p) => {
            const pt = new DOMPoint(...p).matrixTransform(s.getScreenCTM());
            return [pt.x, pt.y];
        }""", [x, y])
    page.evaluate("scrollTo(0,0)")
    if mobile:
        page.touchscreen.tap(*point(297, 85))
        assert abs(float(page.input_value("#stat-volume"))-3) < .04
    else:
        page.mouse.move(*point(203, 126))
        page.mouse.down()
        assert page.input_value("#stat-volume") == "1.5"
        page.mouse.move(*point(295, 126))
        page.mouse.up()
        assert abs(float(page.input_value("#stat-volume"))-2.5) < .025
    select_lab(page,"radiation")
    page.evaluate("scrollTo(0,0)")
    (page.touchscreen.tap if mobile else page.mouse.click)(*point(255, 263))
    assert abs(float(page.input_value("#stat-probe"))-1) < .03
    select_lab(page,"temperature")
    assert page.locator(".stat-plot").count() == 7 and page.is_visible("#stat-tools")
    select_lab(page,"engines")
    assert page.is_visible("#rotate") and page.is_hidden("#stat-presets")
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(offline=True, reduced_motion="reduce")
    page.set_default_timeout(4000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    page.goto(address)
    assert page.eval_on_selector_all("#lab-picker optgroup", "groups => groups.map(g => g.label)") == [
        "Gas", "Engines", "Stats"]
    page.click("#motion")
    assert page.get_attribute('#projection [value="iso"]', "aria-pressed") == "true"
    for name in ("first-law", "ideal-gas"):
        select_lab(page,name)
        before = page.inner_text("#energy")
        toggle_projection(page)
        assert page.is_hidden("#piston[data-shape=disc]") and before == page.inner_text("#energy")
        toggle_projection(page)
        assert page.is_visible("#piston[data-shape=disc]") and before == page.inner_text("#energy")
    # Dragging a handle in orbit mode still compresses the gas.
    page.click('#projection [value="3d"]')
    page.click("#rotate")
    handle = page.locator("#piston circle").bounding_box()
    x, y = handle["x"] + handle["width"]/2, handle["y"] + handle["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y+36, steps=5)
    page.mouse.up()
    assert 8 < float(page.input_value("#volume")) < 24
    page.fill("#volume", "24")
    page.click("#rotate")
    page.click('#projection [value="iso"]')
    dark = chamber_colours(page)
    handle = page.locator("#piston circle").bounding_box()
    x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 120, steps=5)
    page.mouse.up()
    assert page.input_value("#volume") == "8"
    assert chamber_colours(page) == dark
    set_theme(page, "light")
    assert all(a != b for a, b in zip(dark, chamber_colours(page)))
    assert page.input_value("#volume") == "8"
    set_theme(page, "contrast")
    assert page.input_value("#volume") == "8"
    set_theme(page, "dark")
    assert chamber_colours(page) == dark and page.input_value("#volume") == "8"
    page.select_option("#kind", "adiabatic")
    compressed = chamber_colours(page)
    assert compressed[1] != dark[1] and compressed[::2] == dark[::2]
    assert page.is_visible("#piston[data-shape=disc]")
    assert "476.2 K" in page.inner_text("#readings")
    assert "PV = nRT" == page.text_content("#equation")
    assert "1.00 × 8.31446 × 476.2" in page.text_content("#substitution")
    assert page.is_hidden("#a") and page.is_hidden("#b")
    page.click('#dim button[value="2"]')
    assert page.is_hidden("#piston[data-shape=disc]")
    assert page.input_value("#volume") == "8" and chamber_colours(page)[1] != compressed[1]
    assert "600.0 K" in page.inner_text("#readings")
    assert "PA=nRT" in "".join(page.text_content("#equation").split())
    assert "Area" in page.inner_text("#volume-control") and "m²" in page.inner_text("#volume-control")
    for selector in ["#stage", "#chart", "#readings"]:
        labels = page.text_content(selector)
        assert "N/m" in labels and "m²" in labels and "kPa" not in labels
    page.click("#guide")
    assert "PA²" in page.inner_text("article")
    page.keyboard.press("Escape")
    page.click('#dim button[value="3"]')
    assert "476.2 K" in page.inner_text("#readings")
    page.select_option("#kind", "isochoric")
    assert page.is_hidden("#volume") and page.is_visible("#finalT")
    # The grey padlock replaces the draggable handle. Dragging it has no effect.
    handle = page.locator("#piston .handle.locked circle").bounding_box()
    assert not page.is_visible("#stage.free")
    assert "Piston locked" in page.text_content("#heat-description")
    x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + 80, steps=4)
    page.mouse.up()
    assert page.input_value("#volume") == "8" and "16.00 L" in page.inner_text("#readings")
    page.fill("#finalT", "150")
    assert page.is_visible("#remove-heat .ice") and "Heat out" in page.text_content("#stage")
    page.fill("#finalT", "300")
    assert page.is_visible('#stage [data-heat="none"]')
    # Tapping either picture changes the gas even from zero heat.
    page.click("#add-heat .burner")
    assert page.input_value("#finalT") == "325" and page.input_value("#startT") == "300"
    assert "16.00 L" in page.inner_text("#readings") and "Added 311.8 J" in page.inner_text("#transfer")
    page.click("#remove-heat .ice")
    assert page.input_value("#finalT") == "300" and "Removed 311.8 J" in page.inner_text("#transfer")
    page.press("#remove-heat", "Enter")
    assert page.input_value("#finalT") == "275"
    page.fill("#finalT", "40000")
    assert page.is_disabled("#add-heat") and page.is_enabled("#remove-heat")
    page.fill("#finalT", "600")
    assert page.is_visible("#add-heat .burner") and "Heat in" in page.text_content("#stage")
    assert "600.0" in page.inner_text("#readings")
    page.click("#reset")
    assert page.is_visible("#stage.free") and not page.is_visible("#piston .locked")
    assert page.input_value("#volume") == "24"
    page.click("#guide")
    page.keyboard.press("Escape")
    page.click("#remove-heat")
    assert page.input_value("#volume") == "23.5" and "300.0 K" in page.inner_text("#readings")
    assert page.is_visible("#stage .flow-out") and page.is_hidden("#stage .flow-in")
    assert page.is_visible("#stage .reference") and page.is_hidden("#stage .direction")
    select_lab(page, "first-law")
    page.wait_for_selector("#route")
    assert page.is_disabled("#remove-heat") and page.is_enabled("#add-heat")
    page.click("#add-heat")
    assert page.input_value("#time") == "0.05"
    page.click("#remove-heat")
    assert page.input_value("#time") == "0"
    page.click("#next")
    page.click("#next")
    a = page.inner_text("#energy")
    page.click('#route [value="expand"]')
    assert page.input_value("#time") == "2" and page.inner_text("#energy") != a
    page.click("#previous")
    page.click("#play")
    page.wait_for_function("Number(document.querySelector('#time').value) > 1.05")
    page.click("#play")
    select_lab(page, "carnot")
    page.wait_for_selector("#mode")
    page.fill("#time", "1.5")
    assert page.is_disabled("#add-heat") and page.is_disabled("#remove-heat")
    page.fill("#time", "2")
    assert page.is_disabled("#add-heat")
    page.click("#remove-heat")
    assert page.input_value("#time") == "2.05" and "Removed" in page.inner_text("#transfer")
    page.click("#add-heat")
    assert page.input_value("#time") == "2"
    page.select_option("#mode", "pump")
    page.fill("#hot", "600")
    page.fill("#time", "2.5")
    page.click("#switch")
    assert "COP 2.00" in page.inner_text("#caption")
    set_theme(page, "light")
    export_action(page, "#share")
    saved = page.input_value("article input")
    page.keyboard.press("Escape")
    before = page.inner_text("#energy")
    page.click("#reset")
    page.goto(saved)
    page.wait_for_selector("html[data-theme=light]")
    assert page.inner_text("#energy") == before and page.input_value("#time") == "2.5"
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path())
    assert "Temperature" in svg.getroot()[0].text
    check_apparatus(page)
    page.click("#credits")
    assert "MIT License" in page.inner_text("dialog")
    page.click("#close")
    for width in [320, 390, 768, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 820})
        for name in ["ideal-gas", "first-law", "carnot", "engines"]:
            select_lab(page, name)
            assert page.evaluate("document.body.scrollWidth <= innerWidth"), (width, name)
            assert "NaN" not in page.inner_text("body")
            assert page.is_visible("#stage")
            assert page.is_visible("#chart") == (width > 700)
            if width <= 700:
                page.click("#plot-view")
                assert page.is_visible("#chart") and page.is_hidden("#stage")
                page.click("#chamber-view")
                assert page.is_visible("#stage") and page.is_hidden("#chart")
    select_lab(page, "carnot")
    page.wait_for_selector("#mode")
    for width, height in [(390,844), (1280,720)]:
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        top = page.locator(".stage").bounding_box()["y"]
        page.locator("#credits").scroll_into_view_if_needed()
        assert abs(page.locator(".stage").bounding_box()["y"] - top) < 1
    page.set_viewport_size({"width": 390, "height": 720})
    page.click("#plot-view")
    page.click("#switch")
    export_action(page, "#share")
    plot_url = page.input_value("article input")
    page.keyboard.press("Escape")
    page.click("#reset")
    page.goto(plot_url)
    page.wait_for_selector(".show-plot #chart")
    assert "Temperature" in page.get_attribute("#chart", "aria-label")
    page.goto(saved + "&embed=1")
    page.wait_for_selector("html.embed")
    assert not page.is_visible("header")

    check_first_law(page, address)
    page.goto(address + "#first-law?dim=2&t=2")
    page.wait_for_selector('#dim button[value="2"][aria-pressed="true"]')
    assert "Area ratio" in page.inner_text("#controls")
    planar = page.inner_text("#energy")
    page.click('#dim button[value="3"]')
    assert page.input_value("#time") == "2" and page.inner_text("#energy") != planar
    page.click('#dim button[value="2"]')
    select_lab(page, "carnot")
    page.wait_for_selector("#mode")
    page.fill("#time", "1.5")
    page.click("#plot-view")
    page.click("#switch")
    assert "P–A" in page.inner_text("#plot-view")
    export_action(page, "#share")
    planar_url = page.input_value("article input")
    assert "dim=2" in planar_url
    page.keyboard.press("Escape")
    page.click('#dim button[value="3"]')
    page.goto(planar_url)
    page.wait_for_selector('#dim button[value="2"][aria-pressed="true"]')
    assert page.input_value("#time") == "1.5" and "P–A" in page.inner_text("#plot-view")
    page.click("#plot-view")
    with page.expect_download() as event:
        export_action(page, "#save")
    diagram = "".join(ET.parse(event.value.path()).getroot().itertext())
    assert "Area (m²)" in diagram and "N/m" in diagram
    page.click("#reset")
    assert page.is_visible('#dim button[value="2"][aria-pressed="true"]')

    # The overlay compares this chamber's sample with equilibrium theory.
    page.goto(address + "#ideal-gas?plot=speeds&kind=isochoric&finalT=300")
    page.wait_for_selector("#chart .density")
    assert page.input_value("#model") == "ideal" and not page.is_visible("#correction-view")
    assert "Maxwell" in page.inner_text("#legend")
    assert "RMS 433" in page.text_content("#chart")
    page.fill("#finalT", "1200")
    assert "1200 K" in page.text_content("#chart")
    assert "RMS 865" in page.text_content("#chart")
    page.click('#dim button[value="2"]')
    assert "Rayleigh" in page.inner_text("#legend") and "RMS 706" in page.text_content("#chart")
    page.fill("#amount", "2")
    assert "136 particles" in page.inner_text("#legend")
    assert page.locator("#particles circle").count() == 136
    sample = page.inner_html("#chart .bins")
    page.click("#motion")
    page.wait_for_function("s => document.querySelector('#chart .bins').innerHTML !== s", arg=sample)
    page.click("#motion")
    page.select_option("#kind", "isothermal")
    page.fill("#volume", "8")
    page.select_option("#model", "vdw")
    page.click("#correction-view")
    assert "Excluded area" in page.text_content("#chart")
    assert "N/m" in page.text_content("#chart")
    page.select_option("#model", "virial")
    assert "Third virial" in page.text_content("#chart")
    export_action(page, "#share")
    link = page.input_value("article input")
    assert "plot=corrections" in link and "model=virial" in link
    page.keyboard.press("Escape")
    page.select_option("#model", "ideal")
    assert page.is_hidden("#correction-view") and "Area (m²)" in page.text_content("#chart")
    page.goto(link)
    page.wait_for_selector('#correction-view[aria-pressed="true"]')
    assert "Third virial" in page.text_content("#chart")
    select_lab(page, "carnot")
    page.wait_for_selector("#mode")
    assert page.input_value("#model") == "virial"
    page.fill("#hot", "900")
    page.fill("#cold", "150")
    page.click("#speed-view")
    page.fill("#time", "2")
    assert "RMS 250" in page.text_content("#chart")
    with page.expect_download() as event:
        export_action(page, "#save")
    diagram = "".join(ET.parse(event.value.path()).getroot().itertext())
    assert "Rayleigh" in diagram and "Speed (m/s)" in diagram

    # The two non-ideal models share the same gas, including the ideal limit.
    page.set_viewport_size({"width": 1280, "height": 820})
    page.goto(address + "#ideal-gas?model=virial&amount=2&volume=8&plot=corrections")
    page.wait_for_selector("#kind")
    assert "v = V/n ≈ 4.00 L/mol" in page.text_content("#equation")
    assert "B₂ divided by (v)" in page.get_attribute("#equation", "aria-label")
    assert "900 J·L/mol²" in page.inner_text("#a-control")
    assert "0.80 L/mol" in page.inner_text("#b-control")
    page.fill("#a", "0")
    page.fill("#b", "0")
    assert "Z = 1.0000" in page.text_content("#chart")
    assert page.eval_on_selector_all("#chart rect", "bars => bars.length === 4 && bars.every(b => b.getAttribute('width') === '0')")
    assert "623.58 kPa" in page.inner_text("#substitution")
    assert "623.58 kPa" in page.inner_text("#readings")
    page.fill("#a", "600")
    page.fill("#b", "0.37")
    assert "0.1369 L²/mol²" in page.inner_text("#coefficients")
    b2 = page.inner_text('#coefficients [data-symbol="B₂"] dd span')
    assert b2 in page.text_content("#substitution")
    page.fill("#startT", "100")
    assert "−0.35163 L/mol" in page.inner_text("#coefficients")
    assert "0.1369 L²/mol²" in page.inner_text("#coefficients")
    page.select_option("#model", "vdw")
    assert page.is_hidden("#coefficients")
    assert "divided by (4 − 0.37)" in page.get_attribute("#substitution", "aria-label")
    page.click('#dim button[value="2"]')
    assert "v = A/n ≈ 4.00 m²/mol" in page.text_content("#equation")
    assert "600 J·m²/mol²" in page.inner_text("#a-control")
    assert "Excluded area b" in page.inner_text("#b-control")
    assert "N/m" in page.inner_text("#substitution")
    page.click("#guide")
    assert "a = 600 J·m²/mol²" in page.inner_text("article")
    page.keyboard.press("Escape")
    page.select_option("#model", "virial")
    for name, field in [("first-law", "#route"), ("carnot", "#mode")]:
        select_lab(page, name)
        page.wait_for_selector(field)
        assert page.input_value("#a") == "600" and page.input_value("#b") == "0.37"
        assert "0.1369 m⁴/mol²" in page.inner_text("#coefficients")
    export_action(page, "#share")
    link = page.input_value("article input")
    page.keyboard.press("Escape")
    page.click("#reset")
    assert page.input_value("#a") == "900" and page.input_value("#b") == "0.8"
    page.goto(link)
    page.wait_for_function("document.querySelector('#a').value === '600'")
    assert page.input_value("#b") == "0.37"

    # Changing the colour scale leaves the sample and energy balance alone.
    page.goto(address + "#ideal-gas?kind=isochoric&finalT=300&theme=dark")
    page.wait_for_selector("#finalT")
    assert page.is_visible("#thermal-key") and page.is_hidden("#blackbody-key")
    assert chamber_colours(page)[1] == dark[1]
    for dim in ["2", "3"]:
        page.click(f'#dim button[value="{dim}"]')
        page.fill("#finalT", "100")
        cold = chamber_colours(page)[1]
        page.fill("#finalT", "1500")
        assert len({cold, dark[1], chamber_colours(page)[1]}) == 3
        positions, energy = page.inner_html("#particles"), page.inner_text("#energy")
        page.select_option("#colour", "blackbody")
        assert page.inner_html("#particles") == positions and page.inner_text("#energy") == energy
        assert page.is_visible("#thermal-key") and "1.93 µm" in page.inner_text("#blackbody-key")
        warm = chamber_colours(page)[1]
        page.fill("#finalT", "300")
        assert "9.66 µm" in page.inner_text("#blackbody-key")
        assert chamber_colours(page)[1] == "rgb(255, 0, 0)" != warm
        page.select_option("#colour", "thermal")
    page.select_option("#colour", "blackbody")
    export_action(page, "#share")
    url = page.input_value("article input")
    assert "colour=blackbody" in url
    page.keyboard.press("Escape")
    select_lab(page, "first-law")
    page.wait_for_selector("#route")
    assert page.get_attribute('#colour [value="blackbody"]', "aria-pressed") == "true"
    page.fill("#startT", "1200")
    page.fill("#time", "2")
    assert "visible" in page.inner_text("#blackbody-key")
    set_theme(page, "light")
    select_lab(page, "carnot")
    page.wait_for_selector("#mode")
    page.fill("#time", "2")
    assert "9.66 µm" in page.inner_text("#blackbody-key")
    page.select_option("#colour", "thermal")
    page.goto(url)
    page.wait_for_selector("#finalT")
    assert page.input_value("#colour") == "blackbody" and "9.66 µm" in page.inner_text("#blackbody-key")

    # Drag the colour scale itself, then use the keyboard on the same control.
    bar = page.locator("#thermal-key")
    bar.scroll_into_view_if_needed()
    box = bar.bounding_box()
    y = box["y"] + box["height"] / 2
    page.mouse.move(box["x"] + 10, y)
    page.mouse.down()
    assert page.input_value("#finalT") == "10"
    page.mouse.move(box["x"] + box["width"] - 5, y, steps=5)
    page.mouse.up()
    assert page.input_value("#finalT") == "40000" and page.input_value("#startT") == "300"
    assert "0.0724 µm" in page.inner_text("#blackbody-key")
    bar.press("ArrowLeft")
    assert page.input_value("#finalT") == "39995"
    page.select_option("#colour", "thermal")
    page.select_option("#kind", "adiabatic")
    bar.press("Home")
    assert page.input_value("#startT") == "10" and bar.input_value() == "0"
    page.fill("#startT", "750")
    assert bar.input_value() == page.input_value("#startT-slider")
    assert "750 K" in bar.get_attribute("aria-valuetext")
    page.goto(address + "#carnot?t=2.1")
    page.wait_for_selector("#mode")
    page.click("#play")
    page.wait_for_function("Number(document.querySelector('#time').value) > 2.15")
    bar.press("Home")
    assert page.input_value("#cold") == "10" and page.inner_text("#play") == "Play"
    assert page.input_value("#hot") == "60"
    page.fill("#time", "0.5")
    bar.press("End")
    assert page.input_value("#hot") == "40000" and page.input_value("#time") == "0.5"

    assert page.input_value("#cold") == "6670"
    page.fill("#cold", "39995")
    page.press("#cold", "Enter")
    assert "Efficiency 0.0125%" in page.inner_text("#caption")
    page.click("#switch")
    assert "39995" in page.text_content("#chart") or "39996" in page.text_content("#chart")

    # The spectrum and hue update together without changing the gas model.
    page.goto(address + "#ideal-gas?kind=isochoric&finalT=5800&plot=spectrum")
    page.wait_for_selector("#chart .planck")
    assert page.input_value("#colour") == "blackbody"
    assert "0.500 µm · visible" in page.inner_text("#blackbody-key")
    sun = chamber_colours(page)[1]
    peak = page.locator(".wien-peak")
    visible = float(peak.get_attribute("cx"))
    page.click('#references [data-kelvin="20000"]')
    assert page.input_value("#finalT") == "20000"
    assert "ultraviolet" in page.inner_text("#blackbody-key")
    assert float(peak.get_attribute("cx")) < visible and chamber_colours(page)[1] != sun
    page.press("#finalT-slider", "Home")
    assert "290 µm · IR" in page.text_content("#chart") and page.is_disabled("#remove-heat")
    assert float(peak.get_attribute("cx")) > visible and chamber_colours(page)[1] == "rgb(255, 0, 0)"
    page.click('#dim button[value="2"]')
    page.click('#references [data-kelvin="2700"]')
    assert page.input_value("#finalT") == "2700" and "1.07 µm · IR" in page.text_content("#chart")
    export_action(page, "#share")
    spectrum_url = page.input_value("article input")
    assert "plot=spectrum" in spectrum_url and "dim=2" in spectrum_url
    page.keyboard.press("Escape")
    page.click("#reset")
    page.goto(spectrum_url)
    page.wait_for_selector("#chart .planck")
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path()).getroot()
    assert "Blackbody spectrum at 2700.0 K" in svg[0].text
    assert svg.find('.//*[@id="visible-band"]') is not None
    page.goto(address + "#carnot?model=virial&t=1.3&plot=spectrum")
    page.wait_for_selector("#mode")
    assert page.is_disabled('#references [data-kelvin="20000"]')
    page.click('#references [data-kelvin="5800"]')
    assert page.input_value("#hot") == "17195" and page.input_value("#time") == "1.3"
    page.goto(address + "#ideal-gas?model=vdw&a=1200&amount=0.5&startT=25")
    page.wait_for_selector("#a")
    assert page.input_value("#startT") == "25"
    page.fill("#amount", "2")
    assert page.input_value("#startT") == "95" and "95 K" in page.inner_text("#stability")
    page.click("#spectrum-view")
    assert page.input_value("#colour") == "blackbody" and page.is_visible(".planck")

    # A saved position stays put, even for users who normally see autoplay.
    page.emulate_media(reduced_motion="no-preference")
    page.goto(address + "#first-law")
    page.wait_for_selector("#route")
    page.wait_for_function("Number(document.querySelector('#time').value) > 0.02")
    assert page.inner_text("#play") == "Pause" and page.get_attribute("#loop", "aria-pressed") == "false"
    page.fill("#time", "1.97")
    assert page.inner_text("#play") == "Play"
    page.click("#play")
    page.wait_for_function("document.querySelector('#play').innerText === 'Replay'")
    assert page.input_value("#time") == "2"
    page.goto(address + "#carnot")
    page.wait_for_selector("#mode")
    page.wait_for_function("Number(document.querySelector('#time').value) > 0.02")
    assert page.get_attribute("#loop", "aria-pressed") == "true"
    page.fill("#time", "3.97")
    page.click("#play")
    page.focus("#try a")
    page.wait_for_function("Number(document.querySelector('#time').value) < 1")
    assert page.inner_text("#play") == "Pause" and page.is_visible("#try a:focus")
    page.click("#play")
    page.click("#loop")
    page.fill("#time", "3.97")
    page.click("#play")
    page.wait_for_function("document.querySelector('#play').innerText === 'Replay'")
    page.goto(address + "#first-law?t=0")
    page.wait_for_selector("#route")
    page.wait_for_timeout(180)
    assert page.input_value("#time") == "0" and page.inner_text("#play") == "Play"
    page.goto(address + "#carnot?motion=off")
    page.wait_for_selector("#mode")
    assert page.inner_text("#play") == "Play"
    page.click("#try a")
    page.wait_for_selector(".flywheel")
    page.wait_for_function("Number(document.querySelector('#time').value) > 0.02")
    assert page.is_visible(".wheel-speed") and page.is_visible(".light-wheel")
    assert page.is_hidden("#dim") and page.is_hidden("#motion")
    page.click("#phases button:nth-child(2)")
    assert page.input_value("#time") == "1.5" and page.inner_text("#play") == "Play"
    assert "Isochoric" in page.inner_text("#leg") and "held for display" in page.inner_text("#caption")
    assert "rad/s" in page.inner_text("#substitution")
    assert "60.2%" in page.inner_text("#compare") and "49.5%" in page.inner_text("#compare")
    page.click('#cycles [value="diesel"]')
    assert "Isobaric" in page.inner_text("#leg") and "Gas → shaft" in page.text_content("#stage")
    before = page.inner_text("#energy")
    page.fill("#inertia", "0.04")
    assert page.is_hidden(".light-wheel")
    light = int(page.text_content("#chart").split("Swing ")[1].split(" rpm")[0])
    rim = page.inner_html("#stage .flywheel")
    page.fill("#inertia", "0.2")
    assert page.inner_html("#stage .flywheel") != rim
    assert page.is_visible(".light-wheel") and page.inner_text("#energy") == before
    assert int(page.text_content("#chart").split("Swing ")[1].split(" rpm")[0]) < light
    page.click("#plot-view")
    assert "Volume (mL)" in page.text_content("#chart") and "49.5%" in page.inner_text("#substitution")
    page.click("#switch")
    assert "Entropy change" in page.text_content("#chart")
    page.click("#wheel-view")
    page.fill("#compression", "18.5")
    page.fill("#heat", "850")
    export_action(page, "#share")
    piston_url = page.input_value("article input")
    assert "cycle=diesel" in piston_url and "plot=flywheel" in piston_url
    page.keyboard.press("Escape")
    page.click("#reset")
    assert page.input_value("#time") == "0" and page.input_value("#inertia") == "0.08"
    page.goto(piston_url)
    page.wait_for_selector('#cycles [value="diesel"][aria-pressed=true]')
    assert page.input_value("#heat") == "850" and page.input_value("#compression") == "18.5"
    assert page.input_value("#time") == "1.5" and page.inner_text("#play") == "Play"
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path()).getroot()
    assert "Diesel" in svg[0].text and "Crank angle" in "".join(svg.itertext())
    page.click("#guide")
    assert "flywheel" in page.inner_text("article").lower()
    page.keyboard.press("Escape")
    page.click("#play")
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("document.querySelector('#play').innerText === 'Play'")
    # Two complete crank revolutions, with the same fuel as the air cycle.
    page.click("#related")
    page.wait_for_selector(".four-stroke .injector")
    assert page.input_value("#compression") == "17" and page.input_value("#advance") == "8"
    assert "Inlet opens" in page.inner_text("#caption") and "Opening" in page.text_content("#stage")
    page.click("#fire")
    assert page.is_visible(".ignition") and "Fuel injection" in page.inner_text("#caption")
    assert "352°" in page.text_content("#chart")
    page.click("#next")
    assert page.input_value("#time") == "2" and "Compression ignition" in page.inner_text("#caption")
    page.click("#next")
    assert "blowdown" in page.inner_text("#caption") and "Opening" in page.text_content("#stage")
    page.click('#cycles [value="petrol"]')
    assert page.input_value("#compression") == "10" and page.input_value("#duration") == "36"
    page.fill("#advance", "21")
    page.click("#fire")
    assert "Spark ignition" in page.inner_text("#caption") and "339°" in page.text_content("#chart")
    export_action(page, "#share")
    fire_url = page.input_value("article input")
    assert "#four-stroke?cycle=petrol" in fire_url and "advance=21" in fire_url
    page.keyboard.press("Escape")
    page.click("#plot-view")
    assert "Cylinder volume" in page.text_content("#chart")
    page.fill("#heat","0")
    assert page.is_disabled("#fire") and "Fuel off" in page.text_content("#stage")
    assert page.is_disabled("#advance") and page.is_disabled("#duration")
    page.goto(fire_url)
    page.wait_for_selector(".spark-plug .ignition")
    assert page.is_visible(".pressure-trace")
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path()).getroot()
    assert "Petrol" in svg[0].text and "valve lift" in svg[0].text
    assert event.value.suggested_filename == "four-stroke-petrol-timing.svg"

    # The engine labs share an energy plot and a lost work plot.
    for lab in ("carnot", "engines", "four-stroke", "brayton", "ramjet", "rankine", "refrigeration", "vortex"):
        page.goto(address + f"#{lab}?plot=lost&play=off&t=1.4")
        page.wait_for_selector("#chart .work-band", state="attached")
        assert "Lost for good" in page.inner_text("#legend") and page.is_hidden("#potential-choice")
        page.click("#potential-view")
        # The choice of energy stays from one lab to the next.
        page.click('#potential [value="f"]')
        assert "F =" in page.text_content("#chart")
        page.click('#potential [value="h"]')
        assert "H =" in page.text_content("#chart")
        # The equation and the readings go with the plot in every lab, Carnot too.
        assert "Flow work" in page.inner_text("#readings") and "PV" in page.text_content("#equation").replace(" ", "")
    # Pressing an engine of the race tunes it, in the picture and on the plot.
    page.goto(address + "#race?play=off&t=4")
    page.wait_for_selector("#stage .race-lane", state="attached")
    assert page.is_visible("#compression") and "60.2%" in page.inner_text("#compare")
    page.click("#chart [data-entrant=rankine] text")
    assert page.is_visible("#boiler") and not page.locator("#compression").is_visible()
    lane = page.locator("#stage [data-entrant=diesel]").bounding_box()
    page.mouse.click(lane["x"] + lane["width"]/2, lane["y"] + lane["height"]/3)
    assert page.is_visible("#squeeze") and page.locator("#stage .race-lane.picked[data-entrant=diesel]").count() == 1
    page.fill("#hot", "700")
    assert "Stalled" in page.inner_text("#compare")
    page.click("#rotate")
    lane = page.locator("#stage [data-entrant=otto]").bounding_box()
    page.mouse.click(lane["x"] + lane["width"]/2, lane["y"] + lane["height"]/3)
    assert page.locator("#stage .race-lane.picked[data-entrant=otto]").count() == 1
    page.click("#rotate")
    for plot in ("sweep", "size", "split"):
        page.click(f"#{plot}-view")
        assert page.is_visible("#chart .race-plot")
    # A kept curve stays while a setting changes, and goes when it is let go.
    page.goto(address + "#engines?plot=pv&play=off&t=1.4")
    page.wait_for_selector("#keep-curve")
    # The settings that were tried above may have reached a goal.
    if page.is_visible("#goals button"):
        page.click("#goals button")
    assert page.locator("#goals li").count() == 3 and not page.locator("#goals li.done").count()
    page.click("#keep-curve")
    page.fill("#compression", "18")
    assert page.locator("#chart .kept-curve").count() == 1 and "60.2%" in page.inner_text("#keep-choice")
    assert page.locator("#goals li.done").count() == 1
    export_action(page, "#share")
    assert "keep=" in page.input_value("article input")
    page.keyboard.press("Escape")
    page.click("#keep-curve")
    assert not page.locator("#chart .kept-curve").count()
    # A 2D curve has other units, so it does not stay when a link opens the 3D lab.
    page.goto(address + "#carnot?plot=pv&dim=2&play=off&t=1.4")
    page.click("#keep-curve")
    assert page.locator("#chart .kept-curve").count() == 1
    page.goto(address + "#carnot?plot=pv&dim=3&play=off&t=1.4")
    page.wait_for_function("document.querySelector('#plot-view').textContent === 'P–V'")
    assert not page.locator("#chart .kept-curve").count()
    select_lab(page, "entropy")
    assert page.is_hidden("#keep-choice")
    page.goto(address + "#staged-combustion?plot=potential&play=off&t=1.4")
    page.wait_for_selector("#chart .process-marker", state="attached")
    assert page.is_hidden("#lost-view") and page.is_hidden("#switch")

    page.goto(address + "#carnot")
    page.wait_for_selector("#mode")
    assert page.input_value("#time") == "0" and page.inner_text("#play") == "Play"

    # Carnot and all the machines share one workspace.
    assert page.get_attribute("#lab-picker", "data-group") == "engines"
    select_lab(page, "stirling")
    assert page.is_visible("#stage .regenerator")
    # The lab opens on two syringes as a real engine. What follows is for the
    # ideal cycle of a Gamma engine, with every other setting as it is at first.
    page.goto(address + "#stirling?drive=gamma&physics=ideal&play=off")
    page.wait_for_selector(".gamma-engine")
    assert page.is_visible(".gamma-engine") and page.locator(".crank-link").count() == 2
    assert page.get_attribute('#drive [aria-pressed="true"]',"value") == "gamma"
    assert page.is_visible("#lead") and page.is_hidden("#ratio")
    page.fill("#lead", "110")
    page.click("#strokes-view")
    assert page.is_visible(".displacer-travel") and "110°" in page.text_content("#chart")
    # A quarter-turn of the wheel is one quarter of the cycle, even for
    # a projected circle. Use the wheel's SVG transform to aim the drag.
    page.click("#phases button:first-child")
    for view in ("depth", "flat"):
        pts = quarter_turn(page)
        before = float(page.input_value("#time"))
        page.mouse.move(*pts[0])
        page.mouse.down()
        for point in pts[1:]:
            page.mouse.move(*point)
        page.mouse.up()
        assert abs(float(page.input_value("#time")) - before - 1) < .015
        toggle_projection(page)
    # A piston engine turns its crank by half a turn in a leg, so a quarter takes half a leg.
    gamma_url = page.url
    page.goto(address+"#engines?t=0.2&play=off")
    page.wait_for_selector(".wheel-handle", state="attached")
    for view in ("depth", "flat"):
        assert page.get_attribute("#stage", "data-view") == view
        page.fill("#time", "0.2")
        pts = quarter_turn(page)
        page.mouse.move(*pts[0])
        page.mouse.down()
        for point in pts[1:]:
            page.mouse.move(*point)
        page.mouse.up()
        assert abs(float(page.input_value("#time")) - .7) < .03, page.input_value("#time")
        toggle_projection(page)
    page.goto(gamma_url)
    page.wait_for_selector("#drive", state="visible")
    page.click("#guide")
    assert "Gamma engine" in page.inner_text("article") and "Cambridge" in page.inner_text("article")
    page.keyboard.press("Escape")
    page.click('#drive [value="wheel"]')
    assert page.is_visible(".cam-drive") and page.is_hidden("#lead") and page.is_visible("#ratio")
    page.fill("#regeneration", "100")
    # The line under the picture has the work. 300 K over 900 K leaves two thirds of the heat.
    assert "119.4 kJ/kg" in page.inner_text("#substitution")
    assert "179.0 kJ/kg" in page.inner_text("#compare") and "66.7%" in page.inner_text("#compare")
    page.click("#switch")
    assert page.is_visible("#chart .process-marker")

    # The pistons share a single wheel and its kinetic energy.
    assert page.locator(".flywheel").count() == 1
    page.click("#phases button:nth-child(2)")
    page.click("#wheel-view")
    assert page.is_visible(".wheel-speed") and "rad/s" in page.inner_text("#substitution")
    page.fill("#inertia", "0.04")
    light = int(page.text_content("#chart").split("Swing ")[1].split(" rpm")[0])
    rim = page.inner_html("#stage .flywheel")
    page.fill("#inertia", "0.2")
    assert page.inner_html("#stage .flywheel") != rim
    assert int(page.text_content("#chart").split("Swing ")[1].split(" rpm")[0]) < light
    toggle_projection(page)
    assert page.is_hidden(".rim-depth")
    export_action(page, "#share")
    shaft_url = page.input_value("article input")
    assert "plot=flywheel" in shaft_url and "depth=flat" in shaft_url
    page.keyboard.press("Escape")
    page.click('#drive [value="pistons"]')
    assert page.is_hidden(".flywheel") and page.is_hidden("#inertia")
    assert page.is_hidden("#wheel-view") and page.is_visible(".process-marker")
    page.goto(shaft_url)
    page.wait_for_selector(".wheel-marker")
    assert page.input_value("#time") == "1.5" and page.input_value("#inertia") == "0.2"
    assert page.get_attribute('#projection [value="iso"]', "aria-pressed") == "false"
    toggle_projection(page)
    assert page.is_visible(".rim-depth")

    # Camera drags leave the timing, cycle and readings untouched.
    page.click('#projection [value="3d"]')
    page.click("#rotate")
    for drive in ["gamma", "pistons", "wheel"]:
        page.click(f'#drive [value="{drive}"]')
        stage = page.locator("#stage")
        before = page.inner_text("#energy"), page.input_value("#time"), page.inner_html("#chart")
        model = stage.locator(".orbit-model")
        home = model.inner_html()
        # Further down the page a button would be pressed, so the picture may be off the screen.
        page.evaluate("scrollTo(0,0)")
        bounds = stage.bounding_box()
        x, y = bounds["x"]+bounds["width"]*.3, bounds["y"]+bounds["height"]*.5
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-100,y+28,steps=8)
        page.mouse.up()
        assert home != model.inner_html()
        assert page.locator(".flywheel").count() == (0 if drive == "pistons" else 1)
        stage.press("Home")
        assert home == model.inner_html()
        stage.press("ArrowLeft")
        stage.press("ArrowUp")
        assert home != model.inner_html()
        assert before == (page.inner_text("#energy"), page.input_value("#time"), page.inner_html("#chart"))
        page.click("#recenter")
        assert home == model.inner_html()
        if drive == "gamma":
            # Aim at two points one quarter-turn apart on the actual
            # projected wheel. Its transparent hit path starts at angle 0.
            points = page.eval_on_selector(".wheel-handle", """path => {
                const m = path.getScreenCTM()
                return path.getAttribute('d').slice(1).split('L').slice(0,10).map(pair => {
                    const p = new DOMPoint(...pair.split(' ').map(Number)).matrixTransform(m)
                    return [p.x,p.y]
                })
            }""")
            start = float(page.input_value("#time"))
            page.mouse.move(*points[0])
            page.mouse.down()
            for point in points[1:]:
                page.mouse.move(*point)
            page.mouse.up()
            assert abs((start-float(page.input_value("#time"))) % 4 - 1) < .03
    stage.press("ArrowRight")
    rotated = stage.inner_html()
    export_action(page, "#share")
    orbit_url = page.input_value("article input")
    assert "depth=3d" in orbit_url and "yaw=" in orbit_url and "pitch=" in orbit_url
    page.keyboard.press("Escape")
    page.click("#recenter")
    page.goto(orbit_url)
    page.wait_for_selector(".orbit-model")
    assert rotated == stage.inner_html()
    check_temperature(page, address)
    page.click("#recenter")
    page.click("#rotate")
    page.click('#projection [value="iso"]')

    # The same gas model can be drawn flat or as a cutaway. All engine
    # pictures respond to the shared switch without resetting the model.
    for lab in ("ideal-gas", "first-law", "carnot", "engines", "four-stroke", "stirling", "brayton", "ramjet",
                "staged-combustion", "rankine", "refrigeration", "vortex"):
        select_lab(page, lab)
        before = page.inner_text("#energy"), page.input_value("#time")
        relief = page.inner_html("#stage")
        assert page.get_attribute("#stage", "data-view") == "depth"
        toggle_projection(page)
        assert page.get_attribute("#stage", "data-view") == "flat"
        assert page.inner_html("#stage") != relief, lab
        assert before == (page.inner_text("#energy"), page.input_value("#time"))
        toggle_projection(page)
        # Arming free rotation keeps the annotated home view. Switching
        # projections preserves a rotated camera and the physical state.
        page.click("#rotate")
        assert page.is_visible(".orbit-model"), lab
        if lab not in ("ideal-gas", "first-law", "carnot"):
            assert relief == page.inner_html("#stage"), lab
        page.locator("#stage").press("ArrowRight")
        turned = page.inner_html("#stage")
        assert turned != relief, lab
        if lab in ("rankine", "refrigeration"):
            assert page.is_visible(".outlet-dial") and page.is_visible("#caption .outlet-reading")
            assert "% liquid" in page.inner_text("#caption")
        if lab == "vortex":
            check_apparatus(page)
        assert page.is_visible(".orbit-model"), lab
        page.click('#projection [value="3d"]')
        assert page.inner_html("#stage") != turned, lab
        page.click('#projection [value="iso"]')
        if lab not in ("ideal-gas", "first-law", "carnot"):
            assert page.inner_html("#stage") == turned, lab
        page.click("#recenter")
        assert page.is_visible(".orbit-model"), lab
        if lab not in ("ideal-gas", "first-law", "carnot"):
            assert relief == page.inner_html("#stage"), lab
        page.click("#rotate")
        assert before == (page.inner_text("#energy"), page.input_value("#time")), lab
    assert page.is_visible(".vortex") and "50%" in page.text_content("#stage")
    page.fill("#split", "20")
    page.fill("#separation", "0")
    assert page.text_content("#stage").count("300.0 K") >= 3
    page.fill("#separation", "65")
    page.click("#cooling-view")
    assert "Cooling per kg" in page.text_content("#chart")
    page.fill("#split", "50")
    handle = page.locator(".valve-handle").bounding_box()
    x, y = handle["x"] + handle["width"]/2, handle["y"] + handle["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x - 30, y, steps=6)
    page.mouse.up()
    assert page.input_value("#split") == "70" and page.input_value("#time") == "2.5"
    assert "Cold · 70%" in page.text_content("#stage")
    # Varying the pressure moves the curves while the scale stays fixed.
    for button in ("#outlets-view", "#cooling-view"):
        page.click(button)
        ticks = page.locator(".separation-chart text").all_text_contents()[2:]
        line = page.locator('.separation-chart path[stroke-width="3.5"]').first
        page.fill("#pressure", "2")
        low = line.get_attribute("d")
        page.fill("#pressure", "10")
        assert low != line.get_attribute("d") and ticks == page.locator(".separation-chart text").all_text_contents()[2:]

    # The combustor inherits the compressor settings and preserves turbine efficiency.
    select_lab(page, "brayton")
    page.click('#fuel [value="hydrogen"]')
    page.fill("#excess", "3.5")
    page.fill("#ratio", "15")
    page.fill("#turbine", "83")
    page.click("#plot-view")
    page.click("#phases button:nth-child(3)")
    page.click("#burner-panel")
    assert "#brayton" in page.url and page.input_value("#lab-picker") == "brayton"
    assert not page.locator('#lab-picker option[value="combustion"]').count()
    page.wait_for_selector(".burner-core")
    assert "H₂" in page.text_content("#equation") and page.is_hidden("#timeline")
    assert page.locator("#chart .product").last.get_attribute("width") == "0"
    assert page.input_value("#ratio") == "15" and page.input_value("#excess") == "3.5"
    page.click("#outlet-view")
    assert "Outlet temperature" in page.text_content("#chart")
    page.fill("#excess", "4")
    page.click("#cycle-panel")
    assert page.input_value("#time") == "2.5" and page.get_attribute("#plot-view","aria-pressed") == "true"
    page.wait_for_selector(".gas-turbine")
    assert page.get_attribute('#fuel [value="hydrogen"]',"aria-pressed") == "true" and page.input_value("#excess") == "4"
    assert page.input_value("#turbine") == "83"

    page.click("#burner-panel")
    assert page.get_attribute("#outlet-view","aria-pressed") == "true"
    page.click('#fuels [value="methane"]')
    export_action(page, "#share")
    burner_url = page.input_value("article input")
    assert "#brayton?" in burner_url and "detail=burner" in burner_url and "t=2.5" in burner_url
    page.keyboard.press("Escape")
    page.goto(address+"#combustion?fuel=hydrogen")
    page.wait_for_selector(".burner-core")
    assert page.input_value("#lab-picker") == "brayton" and "H₂" in page.text_content("#equation")
    page.goto(burner_url)
    page.wait_for_selector("#outlet-view[aria-pressed=true]")
    assert "CH₄" in page.text_content("#equation")
    for port, t in [("in","1"),("out","2")]:
        page.click("#burner-"+port)
        assert page.input_value("#time") == t and page.inner_text("#play") == "Play"
        page.click("#burner-panel")
    toggle_projection(page)
    assert page.is_visible(".burner-core") and page.get_attribute("#stage", "data-view") == "flat"
    toggle_projection(page)

    # A gas turbine starts from rest, and keeps its plots to itself.
    page.goto(address + "#brayton?play=off&mode=run")
    page.wait_for_selector("#actions button", state="attached")
    assert page.is_visible("#power-view") and page.is_hidden("#brayton-mode")
    assert page.locator("#chart .turbine-history").count() == 1 and "At rest" in page.inner_text("#leg")
    page.click("#flowmap-view")
    assert page.locator("#chart .compressor-map").count() == 1
    page.click("#power-view")
    assert page.locator("#chart .turbine-power").count() == 1
    page.get_by_role("button", name="One loop").click()
    assert page.is_hidden("#power-view") and page.is_visible("#brayton-mode")
    # A ramjet that flies has its own plots and buttons, and gives them back.
    page.goto(address + "#ramjet?play=off&mode=fly")
    page.wait_for_selector("#actions [value=boost], #actions button", state="attached")
    assert page.is_visible("#history-view") and page.locator("#chart .flight-history").count() == 1
    page.click("#forces-view")
    assert page.locator("#chart .flight-forces").count() == 1
    page.click("#envelope-view")
    assert page.locator("#chart .flight-map").count() == 1
    page.click("#lost-view")
    assert page.is_visible("#chart")
    page.goto(address + "#ramjet?play=off")
    page.wait_for_selector("#stage .ramjet", state="attached")
    assert page.is_hidden("#history-view")

    # The burner, air-breathing ramjet and staged rocket are different experiments.
    select_lab(page, "ramjet")
    assert page.is_visible(".ramjet") and page.is_visible(".ramjet-chart")
    page.fill("#heat", "0")
    assert page.is_hidden(".plant-flame") and "drag" in page.inner_text("#compare")
    page.fill("#recovery", "100")
    assert "0.0 N per kg/s" in page.inner_text("#internal")
    assert "Enthalpy" in page.text_content(".jet-readings")
    page.click("#pressure-view")
    assert "Static" in page.text_content(".jet-readings")
    page.click('#stage .plant-unit[data-leg="1"]')
    assert page.input_value("#time") == "1.5" and "Total" in page.text_content("#chart")
    page.click("#try a")
    page.wait_for_selector(".rocket")
    assert page.locator(".preburner").count() == 2 and "100.0%" in page.inner_text("#internal")
    page.select_option("#variant", "fuel")
    assert page.locator(".preburner").count() == 1 and page.is_visible(".pump-drive")
    page.fill("#crossfeed", "30")
    assert "2.20 + 2.80" in page.inner_text("#substitution")
    page.select_option("#variant", "oxidiser")
    assert "4.30 + 0.70" in page.inner_text("#substitution")
    page.click("#release-view")
    page.click(".turbine")
    assert page.input_value("#time") == "2.5" and page.is_visible(".release-chart")
    export_action(page, "#share")
    rocket_url = page.input_value("article input")
    assert "#staged-combustion?" in rocket_url and "variant=oxidiser" in rocket_url
    page.keyboard.press("Escape")
    page.click("#reset")
    page.goto(rocket_url)
    page.wait_for_selector(".release-chart")
    assert page.input_value("#time") == "2.5" and page.input_value("#crossfeed") == "30"
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path()).getroot()
    assert "Staged" in svg[0].text and "Main chamber" in "".join(svg.itertext())
    page.click("#guide")
    assert "open gas-generator" in page.inner_text("article")
    page.keyboard.press("Escape")

    # Hold a click over a redraw of the running diagram.
    page.emulate_media(reduced_motion="no-preference")
    select_lab(page, "rankine")
    page.wait_for_function("Number(document.querySelector('#time').value) > 0.02")
    # The animated plant is redrawn each frame. Read the current unit and
    # its bounds in one browser task before holding the mouse down.
    box = page.evaluate("""document.querySelector('#stage .plant-unit[data-leg="1"]')
        .getBoundingClientRect().toJSON()""")
    page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, delay=110)
    assert page.input_value("#time") == "1.5" and page.inner_text("#play") == "Play"
    assert "Wet steam" in page.inner_text("#internal")
    before = page.inner_text("#caption .outlet-reading")
    page.fill("#superheat", "0")
    assert page.inner_text("#caption .outlet-reading") != before and page.input_value("#time") == "1.5"
    page.click("#ph-view")
    assert page.is_visible("#chart .saturation")
    export_action(page, "#share")
    steam_url = page.input_value("article input")
    assert "#rankine?" in steam_url and "plot=ph" in steam_url
    page.keyboard.press("Escape")
    page.click("#reset")
    page.goto(steam_url)
    page.wait_for_selector('#ph-view[aria-pressed="true"]')
    assert page.input_value("#superheat") == "0" and page.input_value("#time") == "1.5"
    assert page.inner_text("#play") == "Play"
    with page.expect_download() as event:
        export_action(page, "#save")
    svg = ET.parse(event.value.path()).getroot()
    assert "Rankine" in svg[0].text and svg.find(".//*[@class='saturation']") is not None

    page.emulate_media(reduced_motion="reduce")
    select_lab(page, "refrigeration")
    assert "3.22" in page.inner_text("#substitution") and "5.26" in page.inner_text("#compare")
    page.select_option("#task", "heating")
    assert "4.22" in page.inner_text("#substitution") and "6.26" in page.inner_text("#compare")
    page.click("#phases button:nth-child(3)")
    assert "Mixture" in page.inner_text("#internal")
    page.click("#credits")
    assert "CoolProp" in page.inner_text("article") and "NIST Chemistry" in page.inner_text("article")
    page.keyboard.press("Escape")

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
    assert phone.is_visible("#remove-heat .ice")
    phone.select_option("#kind", "isochoric")
    assert phone.is_visible("#add-heat .burner") and phone.is_visible("#piston .locked")
    phone.tap("#remove-heat .ice")
    assert phone.input_value("#finalT") == "425"
    button = phone.locator("#add-heat").bounding_box()
    point = {"x": button["x"] + button["width"] / 2, "y": button["y"] + button["height"] / 2}
    session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
    phone.wait_for_function("Number(document.querySelector('#finalT').value) >= 500")
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    held = phone.input_value("#finalT")
    phone.wait_for_timeout(250)
    assert phone.input_value("#finalT") == held and phone.evaluate("scrollY") == 0
    phone.select_option("#kind", "adiabatic")
    assert phone.is_disabled("#add-heat") and phone.is_disabled("#remove-heat")
    assert phone.is_visible('#stage [data-heat="insulated"]') and phone.is_visible("#stage.free")

    phone.select_option("#kind", "isochoric")
    bar = phone.locator("#thermal-key")
    bar.evaluate("el => el.scrollIntoView({block:'end'})")
    box = bar.bounding_box()
    y = box["y"] + box["height"] / 2
    scroll = phone.evaluate("scrollY")
    for step in range(7):
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x": box["x"] + 10 + step * (box["width"] - 20) / 6, "y": y}],
        })
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    assert phone.input_value("#finalT") == "40000" and phone.evaluate("scrollY") == scroll
    assert "40000.0 K" in phone.inner_text("#readings")

    phone.set_viewport_size({"width": 360, "height": 590})
    phone.goto(plot_url)
    phone.wait_for_selector(".show-plot #chart")
    assert phone.locator("#chart").bounding_box()["height"] >= 200
    phone.click("#chamber-view")
    assert phone.locator("#stage").bounding_box()["height"] >= 200
    phone.tap('#dim button[value="2"]')
    assert "N/m" in phone.text_content("#stage")
    phone.tap('#dim button[value="3"]')
    assert "kPa" in phone.text_content("#stage")
    phone.select_option("#model", "virial")
    phone.set_viewport_size({"width": 320, "height": 720})
    phone.tap("#speed-view")
    assert phone.is_visible("#chart .density") and phone.is_visible("#motion")
    phone.tap("#spectrum-view")
    assert phone.is_visible(".planck") and phone.input_value("#colour") == "blackbody"
    assert phone.evaluate("document.body.scrollWidth <= innerWidth")
    phone.tap("#correction-view")
    assert "Third virial" in phone.text_content("#chart")
    assert phone.locator("#chart").bounding_box()["height"] >= 160
    assert phone.eval_on_selector("#substitution", "el => el.scrollWidth <= el.clientWidth")
    assert phone.evaluate("document.body.scrollWidth <= innerWidth")
    select_lab(phone, "engines")
    phone.wait_for_selector(".flywheel")
    assert phone.is_visible("#stage") and phone.is_hidden("#chart")
    phone.tap('#cycles [value="diesel"]')
    phone.tap("#phases button:nth-child(2)")
    assert "Isobaric" in phone.inner_text("#leg")
    phone.tap("#wheel-view")
    assert phone.is_visible(".wheel-speed") and phone.is_hidden("#stage")
    assert phone.evaluate("document.body.scrollWidth <= innerWidth")
    assert phone.eval_on_selector("header", "el => el.scrollWidth <= el.clientWidth")
    phone.tap("#chamber-view")
    assert phone.is_visible(".flywheel")

    phone.tap("#related")
    phone.wait_for_selector(".four-stroke .injector")
    phone.tap("#timing-view")
    assert phone.is_visible(".pressure-trace") and phone.is_hidden("#stage")
    phone.tap("#fire")
    assert phone.is_visible(".ignition") and phone.inner_text("#play") == "Play"
    phone.tap('#cycles [value="petrol"]')
    phone.tap("#fire")
    assert phone.is_visible(".spark-plug .ignition") and phone.evaluate("document.body.scrollWidth <= innerWidth")
    select_lab(phone, "rankine")
    phone.tap('#stage .plant-unit[data-leg="1"]')
    assert phone.input_value("#time") == "1.5" and "Wet steam" in phone.inner_text("#internal")
    phone.tap("#ph-view")
    assert phone.is_visible("#chart .saturation")
    for lab, plot in [("refrigeration", "#switch"), ("brayton", "#plot-view"),
                      ("burner", "#outlet-view"), ("stirling", "#strokes-view")]:
        if lab == "burner":
            phone.tap("#burner-panel")
        else:
            select_lab(phone, lab)
            if lab == "stirling":
                # The timing of the pistons is a plot of the ideal engines.
                phone.goto(address + "#stirling?drive=gamma&physics=ideal&play=off")
                phone.wait_for_selector(".gamma-engine")
        assert phone.is_visible("#stage") and phone.is_hidden("#chart")
        phone.tap(plot)
        assert phone.is_visible("#chart") and phone.is_hidden("#stage")
        assert phone.evaluate("document.body.scrollWidth <= innerWidth")
        if lab == "burner":
            phone.tap('#fuels [value="hydrogen"]')
            assert "H₂" in phone.text_content("#equation")
            export_action(phone, "#share", mobile=True)
            saved = phone.input_value("article input")
            phone.tap("#close")
            phone.goto(saved)
            phone.wait_for_selector("#outlet-view[aria-pressed=true]")
            phone.tap("#cycle-panel")
            assert phone.get_attribute("#plot-view","aria-pressed") == "true"
            assert phone.is_visible("#chart") and phone.get_attribute('#fuel [value="hydrogen"]',"aria-pressed") == "true"
    phone.tap("#chamber-view")
    phone.tap('#drive [value="pistons"]')
    assert phone.is_hidden(".flywheel") and phone.is_hidden("#inertia")
    phone.tap('#drive [value="gamma"]')
    assert phone.locator(".flywheel").count() == 1
    phone.tap("#phases button:first-child")
    for view in ("depth", "flat"):
        assert phone.get_attribute("#stage", "data-view") == view
        before = float(phone.input_value("#time"))
        phone.evaluate("scrollTo(0,0)") # pressing a button further down has scrolled the page
        points = [dict(x=x, y=y) for x,y in quarter_turn(phone)]
        for step, point in enumerate(points):
            session.send("Input.dispatchTouchEvent", {
                "type": "touchMove" if step else "touchStart", "touchPoints": [point],
            })
        session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        assert abs(float(phone.input_value("#time")) - before - 1) < .02
        assert phone.evaluate("scrollY") == 0
        toggle_projection(phone)
    phone.tap('#projection [value="3d"]')
    phone.tap("#rotate")
    phone.evaluate("scrollTo(0,0)")
    bounds = phone.locator("#stage").bounding_box()
    model = phone.inner_html(".orbit-model")
    before = phone.input_value("#time")
    for step in range(7):
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x":bounds["x"]+bounds["width"]*.30+12*step, "y":bounds["y"]+55+6*step}],
        })
    session.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]})
    assert model != phone.inner_html(".orbit-model") and phone.evaluate("scrollY") == 0
    assert before == phone.input_value("#time")
    phone.tap("#recenter")
    assert model == phone.inner_html(".orbit-model")
    phone.tap("#rotate")
    phone.tap('#projection [value="iso"]')
    phone.tap("#wheel-view")
    assert phone.is_visible(".wheel-marker")
    select_lab(phone, "vortex")
    toggle_projection(phone)
    assert phone.is_visible(".vortex") and phone.is_hidden("#tube-bore")
    toggle_projection(phone)
    box = phone.locator(".valve-handle").bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    for step in range(7):
        session.send("Input.dispatchTouchEvent", {
            "type": "touchMove" if step else "touchStart",
            "touchPoints": [{"x": x - 5*step, "y": y}],
        })
    session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    assert phone.input_value("#split") == "70" and phone.evaluate("scrollY") == 0
    phone.tap("#cooling-view")
    assert phone.is_visible(".separation-chart") and phone.evaluate("document.body.scrollWidth <= innerWidth")

    select_lab(phone, "staged-combustion")
    phone.locator(".preburner").first.tap()
    assert phone.input_value("#time") == "1.5"
    phone.tap("#route-view")
    assert phone.is_visible(".route-chart") and phone.evaluate("document.body.scrollWidth <= innerWidth")
    select_lab(phone, "ramjet")
    phone.tap('#stage .plant-unit[data-leg="3"]')
    assert phone.input_value("#time") == "3.5"
    phone.tap("#energy-view")
    assert phone.is_visible(".ramjet-chart") and phone.evaluate("document.body.scrollWidth <= innerWidth")
    select_lab(phone, "first-law")
    assert phone.is_visible("#piston") and phone.is_hidden("#related")
    phone.set_viewport_size({"width":320,"height":720})
    phone.goto(address+"#carnot?hot=40000&cold=39995&mode=fridge&model=virial&t=1&depth=3d&rotate=on")
    phone.wait_for_selector("#stage .orbit-model")
    assert phone.locator("#stage").bounding_box()["height"] >= 190
    assert phone.evaluate("document.body.scrollWidth <= innerWidth && getComputedStyle(document.querySelector('.stage')).position !== 'sticky'")
    check_temperature(phone, address, phone=True)
    select_lab(phone, "first-law")
    assert phone.is_hidden("#stat-tools") and phone.is_enabled("#play")
    assert phone.is_visible("#rotate") and phone.get_attribute("#rotate", "aria-pressed") == "true"
    assert phone.locator("#dim button").all_text_contents() == ["3D", "2D"]
    assert phone.get_attribute("#next", "aria-label") == "Next corner"
    check_pause(browser)
    check_pause(browser, mobile=True)
    check_layout(browser)
    check_statistics(browser)
    check_statistics(browser, mobile=True)
    browser.close()
assert not errors, errors
print("Browser passed with only the standalone document supplied")
