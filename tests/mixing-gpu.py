"""Optional WebGL 2 check and timings for the mixing lab, in offline Chromium.

Run it alone for a check against SwiftShader. With --bench it also times each way
to draw the box, and --hardware asks for the machine's own graphics card.
"""
import argparse
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("--bench", action="store_true")
args.add_argument("--hardware", action="store_true")
args = args.parse_args()
root = Path(__file__).resolve().parents[1]


def serve(route):
    path = root / route.request.url.split("localhost/", 1)[1].split("?")[0].split("#")[0]
    if path.is_file():
        kind = "text/javascript" if path.suffix == ".js" else "text/html"
        route.fulfill(path=path, content_type=kind + "; charset=utf-8")
    else:
        route.fulfill(body="<!doctype html><svg id=stage></svg>", content_type="text/html")


with sync_playwright() as playwright:
    chromium = Path(playwright.chromium.executable_path)
    browser = playwright.chromium.launch(
        executable_path=str(chromium) if chromium.is_file() else shutil.which("chromium"),
        args=[] if args.hardware else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page()
    page.route("**/*", serve)
    page.goto("http://localhost/blank")
    result = page.evaluate("""async bench => {
        const {cloudGL} = await import("/labs/cloud-gl.js"), {shade} = await import("/labs/cloud.js");
        const {flight} = await import("/js/flight.js"), {randomFrom} = await import("/labs/kit/run.js");
        const gas = count => {
            const random = randomFrom(count), column = f => Float64Array.from({length:count},f), speed = () => 4*random()-2;
            return {u0:column(random), v0:column(random), du:column(speed), dv:column(speed)};
        };
        const gl = cloudGL(true);
        if (!gl) throw Error("No WebGL 2");
        const W = 800, H = 400, look = {first:[237,156,101], second:[103,197,237]};
        const canvas = Object.assign(document.createElement("canvas"),{width:W,height:H});
        const ctx = canvas.getContext("2d",{willReadFrequently:true}), read = () => ctx.getImageData(0,0,W,H).data;
        const lines = [], median = list => list.sort((a,b) => a-b)[list.length>>1];
        for (const count of [20000, 300000]) for (const t of [0, .7, 41.3]) {
            const start = gas(count), na = count*.3, strength = Math.min(1.6,.9*W*H/count);
            if (!gl.draw({start,na,t,width:W,height:H,...look,strength})) throw Error("WebGL 2 did not draw");
            ctx.clearRect(0,0,W,H);
            ctx.drawImage(gl.canvas,0,0);
            const a = read();
            shade(ctx,...flight(start,na,"js").cloud(t,W,H),W,H,{...look,strength});
            const b = read();
            // A few particles fall in the next pixel in single precision. Count pixels
            // whose opacity differs, and compare the sums over blocks of the picture.
            let odd = 0, ink = [0,0];
            for (let i=3;i<a.length;i+=4) { if (Math.abs(a[i]-b[i])>3) odd++; ink[0] += a[i]; ink[1] += b[i]; }
            if (odd > .004*W*H || Math.abs(ink[0]/ink[1]-1)>2e-3) throw Error(`${odd} pixels differ at ${count}, t=${t}, ink ${ink}`);
        }
        // The same for a box in three dimensions, turned and in perspective.
        for (const near of [0, .3]) {
            const count = 200000, flat = gas(count), more = gas(count), start = {...flat, w0:more.u0, dw:more.du};
            const lens = [400,200, 500,40,-90, -60,190,70, .2,-.3,.4, near], strength = .9, na = count*.3, t = 1.3;
            if (!gl.draw({start,na,t,width:W,height:H,lens,...look,strength})) throw Error("WebGL 2 did not draw in 3D");
            ctx.clearRect(0,0,W,H);
            ctx.drawImage(gl.canvas,0,0);
            const a = read();
            shade(ctx,...flight(start,na,"js").cloud(t,W,H,lens),W,H,{...look,strength});
            const b = read();
            let odd = 0;
            for (let i=3;i<a.length;i+=4) if (Math.abs(a[i]-b[i])>3) odd++;
            if (odd > .004*W*H) throw Error(`${odd} pixels differ in 3D`);
        }
        const start = gas(1000), lost = gl.canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
        const name = gl.name();
        if (bench) for (const count of [1e4,1e5,1e6]) {
            const start = gas(count), na = count/2, strength = .5, cells = [];
            for (const engine of ["js","rust"]) {
                const box = flight(start,na,engine);
                let t = 0;
                const once = () => { const begin = performance.now(); shade(ctx,...box.cloud(t+=.01,W,H),W,H,{...look,strength}); return performance.now()-begin; };
                once(); once();
                cells.push(median(Array.from({length:9},once)));
            }
            let t = 0;
            const once = () => { const begin = performance.now(); gl.draw({start,na,t:t+=.01,width:W,height:H,...look,strength,finish:true}); return performance.now()-begin; };
            once(); once();
            cells.push(median(Array.from({length:9},once)));
            lines.push(`| ${count.toLocaleString("en-GB")} | ${cells.map(v => v.toFixed(1)).join(" | ")} |`);
        }
        lost.loseContext();
        if (gl.draw({start,na:500,t:0,width:W,height:H,...look,strength:1})) throw Error("A lost context must not count as drawn");
        return {name, lines};
    }""", args.bench)
    print("WebGL 2 and JavaScript draw the same gas on " + (result["name"] or "an unnamed renderer"))
    if args.bench:
        print("\n| Particles | JavaScript | Rust | WebGL 2 |\n|---:|---:|---:|---:|")
        print("\n".join(result["lines"]) + "\n\nMilliseconds for a picture of 800 by 400 pixels.")

    # The lab itself: each choice runs, and all of them show the same numbers.
    def sample(mode):
        page.goto("about:blank")
        page.goto("http://localhost/dist/index.html#mixing?count=60000&seed=9&t=0.5&compute=" + mode)
        page.wait_for_selector(f'#stat-compute [value="{mode.split("&")[0]}"][aria-pressed=true]')
        assert page.is_visible("#cloud")
        return page.inner_text("#energy"), page.inner_text("#stat-compute-label")
    wanted = {"js": "JavaScript moves, JavaScript draws", "rust": "Rust moves, Rust draws", "gpu": "Rust moves, WebGL 2 draws"}
    numbers = {mode: sample(mode) for mode in [*wanted, "auto"]}
    assert sample("gpu&dim=3")[1].endswith("WebGL 2 draws")
    for mode, words in wanted.items():
        assert numbers[mode] == (numbers["js"][0], "Computation · " + words), numbers[mode]
    assert numbers["auto"][0] == numbers["js"][0]
    # Auto times both. SwiftShader is far slower than Rust, so it must lose.
    if not args.hardware:
        assert numbers["auto"][1] == "Computation · Rust moves, Rust draws", numbers["auto"]
    print("In the lab, Auto gives: " + numbers["auto"][1])
    browser.close()
