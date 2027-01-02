"""Compare two builds of the gallery in Chromium, lab by lab.

    python3 tools/compare_pages.py BEFORE.html AFTER.html [--labs first-law,stirling] [--skip first-law]

For a change that should move nothing. Every lab opens paused at a fixed place, on a
desktop and on a phone. Each element of the page must have the same words, state, place
and size in both builds, and both pictures the same drawing. What is hidden in both
counts for nothing. Prints what differs and exits with 1. Nothing is fetched: both files are served from memory.
"""
import argparse
import shutil
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ADDRESS = "http://localhost/thermokit/"
SIZES = {"desktop": (1366, 768, False), "phone": (390, 844, True)}
# Settings that bring out controls which the first view of a lab hides.
MORE = {
    "ideal-gas": ["kind=isochoric", "model=virial&plot=corrections", "colour=blackbody&plot=spectrum"],
    "first-law": ["model=vdw&depth=3d"],
    "carnot": ["mode=fridge&plot=ts", "depth=flat&dim=2"],
    "engines": ["cycle=diesel", "labels=parts,volumes,energy"],
    "four-stroke": ["cycle=diesel"],
    "stirling": ["drive=pancake&physics=real&plot=map", "drive=gamma&physics=real&plot=flywheel", "drive=wheel", "drive=pistons",
                 "drive=syringes&physics=ideal&plot=potential"],
    "mixing": ["count=100000"],
}

SNAPSHOT = """() => {
    const names = ["id","title","value","href","aria-pressed","aria-label","aria-describedby","min","max","step","disabled","role","for"];
    const out = [];
    const walk = (el, path) => {
        const r = el.getBoundingClientRect(), style = getComputedStyle(el);
        if (el.closest("svg") && !el.matches("svg")) return;
        const own = [...el.childNodes].filter(n => n.nodeType===3).map(n => n.data.trim()).filter(Boolean).join(" ");
        const key = path+"/"+el.tagName.toLowerCase()+(el.id ? "#"+el.id : "");
        const shown = style.display!=="none" && r.width>0;
        out.push([key, {
            attributes: Object.fromEntries(names.filter(n => el.hasAttribute(n)).map(n => [n,el.getAttribute(n)])),
            words: own, shown, field: el.matches("input,select") ? el.value+(el.checked ? "+" : "") : undefined,
            box: shown ? [r.x,r.y+scrollY,r.width,r.height].map(v => Math.round(v*2)/2) : null,
            look: shown ? [style.fontSize,style.fontWeight,style.color,style.backgroundColor,style.borderRadius,style.cursor].join(" ") : null,
            drawing: el.matches("#stage,#chart") ? el.getAttribute("viewBox")+el.innerHTML : undefined,
        }]);
        [...el.children].forEach((child,i) => walk(child,key+"["+i+"]"));
    };
    walk(document.body,"");
    return out.filter(([key]) => !/\\/(script|style)/.test(key));
}"""


def snapshots(browser, page_file, links, size):
    width, height, phone = SIZES[size]
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=phone,
                            has_touch=phone, reduced_motion="reduce", offline=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""(() => { let seed = 7; Math.random = () => (seed = seed*16807%2147483647)/2147483647; })()""")
    page.route("**/*", lambda route: route.fulfill(path=page_file, content_type="text/html; charset=utf-8")
               if route.request.url == ADDRESS else route.abort())
    for link in links:
        page.goto("about:blank")
        page.goto(ADDRESS + "#" + link)
        # The achievements count what an engine did since the page opened, to the millisecond.
        page.add_style_tag(content="#records { display:none !important }")
        # The map of a running engine is worked out in a thread of its own.
        page.wait_for_timeout(6000 if "plot=map" in link else 700)
        yield link, page.evaluate(SNAPSHOT), list(errors)
        errors.clear()
    page.close()


def differences(before, after):
    a, b = dict(before), dict(after)
    for key in list(a) + [key for key in b if key not in a]:
        if key not in b or key not in a:
            yield key, "missing" if key not in b else "new", ""
            continue
        # Nobody sees what is hidden in both.
        if not a[key]["shown"] and not b[key]["shown"]:
            continue
        for what in a[key]:
            if a[key].get(what) != b[key].get(what):
                x, y = str(a[key].get(what)), str(b[key].get(what))
                if what == "drawing":
                    at = next((i for i, (p, q) in enumerate(zip(x, y)) if p != q), min(len(x), len(y)))
                    x, y = x[max(0, at-40):at+60], y[max(0, at-40):at+60]
                yield key, what, f"{x[:160]}  →  {y[:160]}"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--labs", help="only these, with commas between")
    parser.add_argument("--skip", default="", help="all but these")
    parser.add_argument("--most", type=int, default=12, help="how many differences to print for one view")
    args = parser.parse_args()
    total = views = 0
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page()
        page.route("**/*", lambda route: route.fulfill(path=args.before, content_type="text/html; charset=utf-8"))
        page.goto(ADDRESS)
        found = page.eval_on_selector_all("#lab-picker option", "list => list.map(o => o.value)") + ["combustion"]
        page.close()
        labs = [lab for lab in (args.labs.split(",") if args.labs else found) if lab not in args.skip.split(",")]
        links = [f"{lab}?{'&'.join(filter(None, [extra, 't=.6', 'play=off', 'motion=off', 'seed=42', 'compute=js' if lab == 'mixing' else '']))}"
                 for lab in labs for extra in ["", *MORE.get(lab, [])]]
        for size in SIZES:
            pairs = zip(snapshots(browser, args.before, links, size), snapshots(browser, args.after, links, size))
            for (link, before, old), (_, after, new) in pairs:
                views += 1
                found = list(differences(before, after))
                if new != old:
                    found.insert(0, ("page", "errors", f"{old}  →  {new}"))
                if found:
                    total += 1
                    print(f"{size} {link}: {len(found)} differences")
                    for key, what, detail in found[:args.most]:
                        print(f"  {what} {key[-90:]}  {detail}")
        browser.close()
    print(f"{views} views of {len(labs)} labs compared, {total} with differences.")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
