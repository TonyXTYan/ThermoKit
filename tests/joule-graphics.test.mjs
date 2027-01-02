// The choice of engine and the graphics settings of the Joule Box, without a browser. What needs one is in tests/joule-gpu.py.
import assert from "node:assert/strict";
import { test } from "node:test";
import { pack } from "../js/joule-file.js";
import { inverse } from "../js/joule-card.js";
import { start } from "../js/joule-scenes.js";
import { above, halo } from "../labs/joule-box/draw.js";
import { KEPT, USUAL, kept, timed } from "../labs/joule-box/graphics.js";
import { BETTER, ENOUGH, Works, acted } from "../labs/joule-box/works.js";

test("What the browser kept is read with care", () => {
  for (const text of [null, undefined, "", "x", "null", "[]", "7", '{"engine":"toString","high":"x"}', '{"high":1e9}', '{"high":0}']) assert.deepEqual(kept(text), USUAL, String(text));
  const mine = { engine: "card", drawn: "canvas", glow: "off", frames: "30", readout: "on", high: 6 };
  assert.deepEqual(kept(JSON.stringify(mine)), mine);
  for (const [key, all] of Object.entries(KEPT)) assert.ok(all.includes(USUAL[key]), key);
});
test("The timings say which engine is the quickest", () => {
  assert.match(timed({ ms: { rust: 20, card: 12, js: 94 }, card: "A card" }), /Rust 20 ms, GPU 12 ms, JavaScript 94 ms\. GPU is the quickest/);
  assert.match(timed({ ms: { rust: 20, card: 20.5, js: 94 }, card: "A card" }), /Rust and GPU are about as quick/);
  assert.match(timed({ ms: { rust: 4.04, js: 20 }, card: null }), /Rust 4\.0 ms.*no GPU/);
  assert.ok(acted("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))") && acted("llvmpipe (LLVM 17)") && !acted("Apple M3 Max") && !acted(""));
});

/** A thread without a thread, whose clock goes on by what each engine is said to take. */
function works(takes, { card = { name: () => "A card", lost: false }, size = { W: 160, H: 130 } } = {}) {
  let clock = 0;
  const said = [], it = new Works((message) => said.push(message), (what) => what(), () => clock, () => card);
  const run = start("lava", { ...size, seed: 1 });
  run.step = () => {};                     // the clock is all that matters here
  const send = (engine) => {
    it.hear({ do: "take", turn: 1, ...pack(run), sensors: [], engine });
    it.run.step = () => { clock += takes[it.now_]; it.run.box.steps++; };
    if (it.run.box.kernel) it.run.box.kernel.use = (other) => { it.used = other; }; // and no card is there to be asked
  };
  return { it, said, send, steps: (n) => { for (let k = 0; k < n; k++) { it.owed = it.run.box.dt; it.rooms = 1; it.work(); } } };
}
test("Auto keeps the engine that takes less, and tries a card only for a large box", () => {
  for (const [rust, card, best] of [[30, 20, "card"], [30, 40, "rust"], [30, 30 * BETTER + 1, "rust"]]) {
    const { it, send, steps, said } = works({ rust, card });
    send("auto");
    assert.equal(it.now_, "rust");
    steps(200);
    assert.equal(it.now_, best, `${rust} and ${card} ms`);
    assert.equal(said.at(-1).work.engine, best);
    assert.equal(said.at(-1).work.trying, false);
    assert.ok(Math.abs(it.ms - (best === "card" ? card : rust)) < 1, `${it.ms}`);
    send("auto"); // the same size again: it knows already
    assert.equal(it.trial, null);
    assert.equal(it.now_, best);
  }
  assert.ok(162 * 132 > ENOUGH);
  for (const more of [{ size: { W: 100, H: 80 } }, { card: null }, { card: { name: () => "SwiftShader", lost: false } }]) {
    const { it, send, steps } = works({ rust: 30, card: 1 }, more);
    send("auto"); steps(150);
    assert.equal(it.now_, "rust", JSON.stringify(more));
  }
});
test("An engine that isn't there is replaced, and one that goes away too", () => {
  const card = { name: () => "A card", lost: false }, { it, send, steps } = works({ rust: 3, card: 2, js: 9 }, { card });
  send("card"); steps(5);
  assert.equal(it.now_, "card");
  card.lost = true; steps(2);
  assert.equal(it.now_, "rust");
  send("js");
  assert.equal(it.now_, "js");
  assert.ok(!it.run.box.kernel);
  const none = works({ rust: 3 }, { card: null });
  none.send("card");
  assert.equal(none.it.now_, "rust");
});
test("The timings start from the box as it is, and leave it so", () => {
  const it = new Works(() => {}, () => {}, undefined, () => null), run = start("cooker", { W: 80, H: 72, seed: 2 });
  for (let k = 0; k < 20; k++) run.step();
  it.hear({ do: "take", turn: 1, ...pack(run), sensors: [] });
  const before = Buffer.from(pack(it.run).squares).toString("latin1"), { ms, card } = it.time(40, 4);
  assert.deepEqual(Object.keys(ms), ["rust", "js"]);
  assert.ok(ms.rust > 0 && ms.js > ms.rust);
  assert.equal(card, null);
  assert.ok(Buffer.from(pack(it.run).squares).toString("latin1") === before);
});

test("The inverse of the coarsest level is one", () => {
  let seed = 3;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, w = 7, h = 5, n = w * h;
  const own = Float64Array.from({ length: n }, () => 1e-4 * random()), wx = Float64Array.from({ length: n }, (_, i) => (i % w ? random() : 0)), wy = Float64Array.from({ length: n }, (_, i) => (i >= w ? random() : 0));
  for (const [i, j] of [[9, 10], [16, 17]]) { own[i] = 0; wx[i] = wx[j] = wy[i] = wy[i + w] = 0; } // two with nothing to solve
  const I = inverse(w, h, own, wx, wy);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const on = own[i] > 0 && own[k] > 0, right = i % w < w - 1 ? wx[i + 1] : 0, down = i + w < n ? wy[i + w] : 0;
    let sum = (own[i] + wx[i] + wy[i] + right + down) * I[i * n + k];
    if (wx[i]) sum -= wx[i] * I[(i - 1) * n + k]; if (right) sum -= right * I[(i + 1) * n + k]; if (wy[i]) sum -= wy[i] * I[(i - w) * n + k]; if (down) sum -= down * I[(i + w) * n + k];
    assert.ok(Math.abs(sum - (on && i === k ? 1 : 0)) < 1e-7, `${i}, ${k}: ${sum}`);
  }
});

test("Hotter is brighter, from white at 1000 K to all at 2000 K", () => {
  assert.equal(above(300), 0); assert.equal(above(1000), 0); assert.equal(above(2000), 1); assert.equal(above(3000), 1);
  for (let T = 1010; T < 2000; T += 10) assert.ok(above(T) > above(T - 10));
  // The same as the logarithm of Planck's light at 560 nm, which Wien's law gives there to a thousandth.
  const c = 0.014387769 / 560e-9, light = (T) => Math.log(1 / Math.expm1(c / T));
  for (const T of [1100, 1473, 1800]) assert.ok(Math.abs(above(T) - (light(T) - light(1000)) / (light(2000) - light(1000))) < 1e-5);
  const { box } = start("quench", { W: 80, H: 72 }), px = new Uint8ClampedArray(4 * box.w * box.h), flat = new Uint8ClampedArray(px.length);
  halo(box, px, false); halo(box, flat);
  let hot = 0;
  for (let i = 0; i < px.length; i += 4) { assert.equal(flat[i + 3], 255); if (px[i + 3]) { hot++; assert.ok(px[i] > 100); } assert.equal(px[i], flat[i]); }
  assert.ok(hot > 100);
});
