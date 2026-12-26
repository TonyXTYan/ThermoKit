"""Optional WebGL2 check. Run the local kernel in offline Chromium with SwiftShader."""
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

kernel = Path(__file__).resolve().parents[1] / "js" / "lattice-kernel.js"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=shutil.which("chromium"),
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
        for (const size of [16, 30, 128]) {
            const cpu = latticeKernel(size), gpu = latticeKernel(size, true);
            const expected = Uint8Array.from({length: size ** 2}, (_, i) => i % 7 < 3);
            const cells = expected.slice();
            for (const [seed, step, count, table] of [
                [0, 0, 1, Array(5).fill(1918103641)],
                [0, 0, 1, Array(5).fill(1918103642)],
                [0, 0, 1, [0, 1, unit / 2, unit - 1, unit]],
                [0xffffffff, 1, 13, [10692073, 269200323, 869061511, 1775733643, 2113411983]],
                [0x81234567, 0xfffffff9, 7, [unit, 0, 715827883, 0, unit]],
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
    browser.close()

print("WebGL2 and CPU lattice sweeps agree cell for cell, including after context loss.")
