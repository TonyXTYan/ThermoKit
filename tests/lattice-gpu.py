"""Optional WebGL2 check. Run the local kernel in offline Chromium with SwiftShader."""
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

kernel = Path(__file__).resolve().parents[1] / "js" / "lattice-kernel.js"

with sync_playwright() as playwright:
    # Prefer the matching Playwright build over a system snap launcher.
    chromium = Path(playwright.chromium.executable_path)
    browser = playwright.chromium.launch(
        executable_path=str(chromium) if chromium.is_file() else shutil.which("chromium"),
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(offline=True)
    page.evaluate("""async source => {
        const url = URL.createObjectURL(new Blob([source], {type: "text/javascript"}));
        const { latticeKernel } = await import(url);
        // Capture the detached canvas so we can simulate losing the device mid-run.
        let gl;
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (...args) {
            const context = getContext.apply(this, args);
            if (args[0] === "webgl2") gl = context;
            return context;
        };
        const unit = 2 ** 31;
        for (const size of [8, 16, 24, 30, 32, 64, 96, 128]) {
            const cpu = latticeKernel(size), gpu = latticeKernel(size, true);
            const expected = Uint8Array.from({length: size ** 2}, (_, i) => i % 7 < 3);
            const cells = expected.slice();
            for (const [seed, step, count, table] of [
                [0, 0, 1, Array(5).fill(1918103641)],
                [0, 0, 1, Array(5).fill(1918103642)],
                [0, 0, 1, [0, 1, unit / 2, unit - 1, unit]],
                [0xffffffff, 1, 13, [10692073, 269200323, 869061511, 1775733643, 2113411983]],
                [0x81234567, 0xfffffff9, 17, [unit, 0, 715827883, 0, unit]],
            ]) {
                const thresholds = new Uint32Array(table);
                for (let j = 0; j < count; j++) cpu.sweep(expected, thresholds, seed, step + j);
                gpu.sweep(cells, thresholds, seed, step, count);
                if (cpu.accelerated || !gpu.accelerated) throw Error("Expected CPU and WebGL2");
                const i = cells.findIndex((value, i) => value !== expected[i]);
                if (i >= 0) throw Error(`Mismatch at size ${size}, step ${step}, cell ${i}`);
            }
            // Lose the device at readback. The CPU must start from the original lattice.
            const loss = gl.getExtension("WEBGL_lose_context");
            gl.readPixels = () => loss.loseContext();
            const table = new Uint32Array([unit / 8, unit / 4, unit / 2, unit * 3 / 4, unit * 7 / 8]);
            cpu.sweep(expected, table, 97, 18, 3);
            gpu.sweep(cells, table, 97, 18, 3);
            if (gpu.accelerated || cells.some((v, i) => v !== expected[i])) {
                throw Error("CPU replay diverged after WebGL2 context loss");
            }
            cpu.close();
            gpu.close();
        }
    }""", kernel.read_text(encoding="utf-8"))
    # Exercise the actual gallery and its checkpoint loader, including a
    # large CPU seek between two live WebGL updates.
    bundle = kernel.parents[1] / "dist" / "index.html"
    page.route("**/*", lambda route: route.fulfill(path=bundle, content_type="text/html; charset=utf-8"))
    for lab in ["ising?sampler=bath&field=-0.07", "lattice?mu=-2.1"]:
        def sample(mode):
            page.goto("http://localhost/thermokit/#" + lab + "&compute=" + mode + "&size=32&seed=421&t=0")
            page.wait_for_selector(f'#stat-compute [value="{mode}"][aria-pressed=true]')
            frames = []
            for pos in [1, 2, 3, 597, 598, 599, 600, 601, 602, 603, 420, 421]:
                page.fill("#moment", str(pos))
                page.press("#moment", "Enter")
                assert int(page.input_value("#time")) == pos
                if pos in (1, 2, 3, 598, 601, 603, 421):
                    assert page.inner_text("#stat-compute-label").endswith("WebGL 2" if mode == "auto" else "CPU")
                frames.append((page.inner_html("#stage"),page.inner_text("#energy"),page.inner_html("#chart")))
            return frames
        assert sample("cpu") == sample("auto"), lab
    browser.close()

print("WebGL2 and CPU agree for lattice gas and Ising heat baths, including replay and kernel context loss.")
