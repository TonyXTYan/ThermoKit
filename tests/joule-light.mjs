// The picture from the graphics card against the same sums done here, for tests/joule-gpu.py. It needs a browser with WebGPU, or a processor that acts as one.
import { lightFor } from "../labs/joule-box/light.js";

const half = (n) => { const s = n & 0x8000 ? -1 : 1, e = (n >> 10) & 31, f = n & 1023; return s * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };
export async function check(tell = () => {}) {
  const light = await lightFor({ read: true });
  if (light.no) throw new Error(`No WebGPU: ${light.no}`);
  tell(`WebGPU: ${light.name || "no name"}${light.slow ? ", a processor that acts as a card" : ""}. Brighter than white: ${light.hdr ? "yes" : "no"}`);
  let wrong = ""; // what the browser says about a call it didn't like
  light.device.addEventListener("uncapturederror", ({ error }) => { wrong ||= error.message; });
  // 32 by 16 squares of 10 pixels, 20 from the left and 10 from the top. Noise in all, and some hot ones.
  const w = 32, h = 16, size = [360, 180], rect = [20, 10, 320, 160], pixels = new Uint8ClampedArray(4 * w * h), heat = new Uint8ClampedArray(4 * w * h);
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < pixels.length; i++) pixels[i] = 256 * random();
  for (const [x, y] of [[5, 5], [6, 5], [20, 9], [31, 15], [0, 0]]) heat.set([255, 140, 40, 200], 4 * (y * w + x));
  const back = Object.assign(document.createElement("canvas"), { width: size[0], height: size[1], id: "a" }), c = back.getContext("2d");
  c.fillStyle = "rgb(40, 80, 120)"; c.fillRect(0, 0, ...size);
  // The same here: each half as the mean of four, and the squares between their middles.
  const halves = [];
  for (let from = { w, h, px: Float64Array.from(heat, (v) => v / 255) }, n = 0; n < 4; n++) {
    const to = { w: from.w / 2, h: from.h / 2 }; to.px = new Float64Array(4 * to.w * to.h);
    for (let y = 0; y < to.h; y++) for (let x = 0; x < to.w; x++) for (let k = 0; k < 4; k++) to.px[4 * (y * to.w + x) + k] = Math.round(255 * [0, 1].flatMap((b) => [0, 1].map((a) => from.px[4 * ((2 * y + b) * from.w + 2 * x + a) + k])).reduce((s, v) => s + v, 0) / 4) / 255;
    halves.push(from = to);
  }
  const at = (it, u, v, k) => { const x = u * it.w - 0.5, y = v * it.h - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), px = (a, b) => it.px[4 * (Math.max(0, Math.min(it.h - 1, b)) * it.w + Math.max(0, Math.min(it.w - 1, a))) + k]; return (px(x0, y0) * (1 - x + x0) + px(x0 + 1, y0) * (x - x0)) * (1 - y + y0) + (px(x0, y0 + 1) * (1 - x + x0) + px(x0 + 1, y0 + 1) * (x - x0)) * (y - y0); };
  const want = (X, Y, glow, high) => {
    const u = (X + 0.5 - rect[0]) / rect[2], v = (Y + 0.5 - rect[1]) / rect[3], ground = [40, 80, 120].map((n) => n / 255);
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return ground;
    const i = 4 * (Math.floor(v * h) * w + Math.floor(u * w)), a = pixels[i + 3] / 255, hot = heat[i + 3] / 255, soft = [0, 1, 2, 3].map((k) => [0.5, 0.55, 0.6, 0.5].reduce((s, n, l) => s + n * at(halves[l], u, v, k), 0)), up = (q) => (1 + (high - 1) * q) ** (1 / 2.2);
    return ground.map((g, k) => Math.min(1, g + (pixels[i + k] / 255 - g) * a + glow * soft[k]) * (up(hot) + (hot > 0 ? 0 : 0.35 * glow * (up(Math.min(1, soft[3])) - 1))));
  };
  for (const [glow, high] of [[1, 1], [0, 1], [1.8, 1], ...(light.hdr ? [[1, 4], [0.4, 8]] : [])]) {
    const shown = light.draw({ w, h, pixels, heat, back, size, rect, glow, high }), { device } = light, deep = shown.format === "rgba16float", row = Math.ceil(size[0] * (deep ? 8 : 4) / 256) * 256;
    const buffer = device.createBuffer({ size: row * size[1], usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), commands = device.createCommandEncoder();
    commands.copyTextureToBuffer({ texture: shown }, { buffer, bytesPerRow: row }, size);
    device.queue.submit([commands.finish()]);
    await buffer.mapAsync(GPUMapMode.READ).catch(async (error) => { throw new Error(`${error.message} The card was lost: ${(await Promise.race([light.lost, new Promise((done) => setTimeout(done, 2000))]))?.message ?? "no"}`); });
    const bytes = new DataView(buffer.getMappedRange()), order = shown.format.startsWith("bgra") ? [2, 1, 0] : [0, 1, 2];
    let worst = 0, most = 0;
    for (let Y = 0; Y < size[1]; Y += 3) for (let X = 0; X < size[0]; X += 3) {
      const its = want(X, Y, glow, high);
      order.forEach((from, k) => { const v = deep ? half(bytes.getUint16(Y * row + 8 * X + 2 * from, true)) : bytes.getUint8(Y * row + 4 * X + from) / 255; worst = Math.max(worst, Math.abs(v - its[k]) / Math.max(1, its[k])); most = Math.max(most, v); });
    }
    if (wrong) throw new Error(wrong);
    tell(`Glow ${glow}, highlights ${high}: at most ${(255 * worst).toFixed(1)} of 255 apart, and the brightest is ${(most ** 2.2).toFixed(2)} times white`);
    if (worst > 4 / 255) throw new Error("The card draws another picture");
    if (high > 1 ? !(most > 1.3) : most > 1.001) throw new Error("The brightest isn't as bright as it should be");
  }
  light.close();
  return light.hdr;
}
