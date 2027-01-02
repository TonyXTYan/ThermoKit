// Records the moving pictures of ThermoKit's labs, and the stills under them:
//
//     npm install --prefix PACKAGES @resvg/resvg-js @napi-rs/canvas
//     node record.mjs THERMOKIT PACKAGES OUT [LAB...]
//
// It writes OUT/LAB-dark.mp4, LAB-light.mp4 and a .webp beside each, for the labs that are named or for all of them. THERMOKIT is a clone of main: the labs' own code
// there works out every picture and draws it, with the seed 42, so a clip comes out the same each time. The still is the first picture of the clip, and the clip ends where it
// began, so nothing jumps when it starts or goes round. The first picture is also the one that the front page draws. It needs ffmpeg with libx264 and libwebp.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [kit, packages, out] = process.argv.slice(2, 5).map((it) => resolve(it)), asked = process.argv.slice(5);
const from = createRequire(join(packages, "node_modules/x.js"));
const { createCanvas } = from("@napi-rs/canvas"), { Resvg } = from("@resvg/resvg-js");
const load = (path) => import(join(kit, path));
const [{ labs }, { components }, { frames }, { Run }, { trimmed }, { start }, { paint, halo, dressing }, { looks }] = await Promise.all(
  ["labs/models.js", "labs/texcast.js", "labs/thumbnails.js", "labs/kit/run.js", "tools/site.mjs", "js/joule-scenes.js", "labs/joule-box/draw.js", "js/lab-panel/looks.js"].map(load));
const [WIDTH, HEIGHT, FPS] = [960, 600, 30], BLEND = 14; // pixels, pictures a second, and pictures in which one scene turns into another

// --- what each lab shows ----------------------------------------------------------------------------------------------
// `at(s)` gives the settings of the lab's component s seconds into the clip. Where the clip goes back to the start of an experiment, `cut` says when, and the two pictures blend.

/** From the still's own time to `end`, a rest of `hold` seconds, and then the experiment from its start up to the still again. `pace` is how far the lab's clock goes in a second. */
function again(name, { pace, end, hold = 0, time = frames[name].time, more = {} }) {
  const cut = (end - time) / pace + hold;
  return { seconds: cut + time / pace, cut, at: (s) => ({ ...frames[name], ...more, time: s < cut ? Math.min(end, time + s * pace) : Math.max(0, (s - cut) * pace) }) };
}
/** Once round a cycle of four legs, `seconds` long, which ends where it began. */
const round = (name, seconds = 6) => ({ seconds, at: (s) => ({ ...frames[name], time: (frames[name].time + 4 * s / seconds) % 4 }) });
/** The same for a machine whose flywheel turns unevenly: the lab works out how far it gets in each moment. */
function turning(name, seconds = 5) {
  const { time, ...params } = frames[name], run = new Run(labs.find((lab) => lab.name === name), params, { seed: 42 }), times = [time];
  for (let gone = 0; gone < 4;) {
    run.seek(times.at(-1));
    const next = run.frame.crankTime(run.t, 1 / 200) % 4;
    gone += (next - times.at(-1) + 4) % 4;
    times.push(next);
  }
  run.close();
  return { seconds, at: (s) => ({ ...frames[name], time: times[Math.round(s / seconds * (times.length - 1))] }) };
}
/** A setting that is moved up and down, as a hand would on its slider. */
const moved = (name, key, seconds, to) => ({ seconds, at: (s) => ({ ...frames[name], [key]: to(2 * Math.PI * s / seconds) }) });
/** What the lab shows while it runs on its page, with a clock of our own in place of the browser's. */
const live = (name, seconds, { fade = 0, settings = () => ({}) } = {}) => ({ seconds, fade, live: true, at: (s) => ({ ...frames[name], ...settings(2 * Math.PI * s / seconds) }) });

const plans = {
  "ideal-gas": () => live("ideal-gas", 7, { fade: BLEND, settings: (u) => ({ volume: 22 + 11 * Math.sin(u + Math.asin(2 / 11)) }) }),
  temperature: () => again("temperature", { pace: 0.25, end: 1, hold: 0.7 }),
  "first-law": () => again("first-law", { pace: 0.4, end: 2, hold: 0.6 }),
  carnot: () => round("carnot"),
  engines: () => turning("engines"),
  race: () => again("race", { pace: 0.62, end: 4, hold: 0.7 }),
  "four-stroke": () => round("four-stroke"),
  stirling: () => turning("stirling"),
  brayton: () => round("brayton"), ramjet: () => round("ramjet"), "staged-combustion": () => round("staged-combustion"),
  rankine: () => round("rankine"), refrigeration: () => round("refrigeration"), vortex: () => round("vortex"),
  combustion: () => live("combustion", 3.9), // the dashes of its streams go round in 0.65 s
  entropy: () => again("entropy", { pace: 5, end: 36.9, time: 25.7, more: { speed: "slow" } }), // slowly enough to see each quantum cross
  mixing: () => again("mixing", { pace: 0.36, end: 1.9 }),
  boltzmann: () => again("boltzmann", { pace: 3, end: 18 }),
  brownian: () => again("brownian", { pace: 0.5, end: 2.6 }),
  ising: () => again("ising", { pace: 16, end: 88 }),
  lattice: () => again("lattice", { pace: 18, end: 112 }),
  quantum: () => ({ seconds: 6, at: (s) => ({ ...frames.quantum, time: 50 + 2 * s }) }),
  radiation: () => moved("radiation", "T", 6, (u) => Math.exp(Math.log(5800) + (Math.log(2600) - Math.log(5800)) * (1 - Math.cos(u)) / 2)),
  phases: () => moved("phases", "volume", 7, (u) => 2.4 + 1.8 * Math.sin(u + Math.asin(0.2 / 1.8))),
  feedback: () => ({ seconds: 7.2, fade: BLEND, at: (s) => ({ time: Math.floor(s / 0.45) }) }),
  bosons: () => again("bosons", { pace: 1.6, end: 11 }),
};

// The demon's game waits for somebody to play it. Here the clock counts atoms, and it plays by the best rule for its sensor: swap on a 1, and leave a 0.
const demon = labs.find((lab) => lab.name === "feedback");
const played = { ...demon, static: false, simulate(...its) {
  const game = demon.simulate(...its);
  let n = 0;
  return { get t() { return n; }, end: 20, frame: () => game.frame(), advance(by) { for (const to = n + by; n < to - 1e-9; n++) { const now = game.frame(); now.act(now.report ? "swap" : "keep"); } } };
} };
labs[labs.indexOf(demon)] = played;

const css = readFileSync(join(kit, "labs/theme.css"), "utf8"); // the colours that the labs have on paper, as in tools/build.mjs
const themes = Object.fromEntries(["light", "dark"].map((name) => {
  const its = Object.fromEntries([...css.split(`[data-theme="${name}"]`)[1].split("}")[0].matchAll(/--([\w-]+):\s*(#[\da-f]+)/gi)].map(([, key, value]) => [key, value]));
  return [name, { ...its, grid: its.line }];
}));
const drawn = components(themes), box = { width: 510, height: 314 };

/** Calls back for each picture, in order: `next()` gives its pixels. */
function lab(name, theme) {
  const plan = plans[name](), it = drawn[`thermokit-${name}`], el = {};
  let now = 0, waiting = null, shown;
  globalThis.requestAnimationFrame = (what) => { waiting = what; return 1; };
  globalThis.cancelAnimationFrame = () => { waiting = null; };
  const go = () => { const what = waiting; waiting = null; what?.(now); };
  const pixels = (svg) => {
    const canvas = createCanvas(WIDTH, HEIGHT), c = canvas.getContext("2d"), paper = themes[theme].paper;
    const image = new Resvg(trimmed(svg, name), { fitTo: { mode: "height", value: HEIGHT }, font: { loadSystemFonts: false }, background: paper }).render(); // where a lab is cut out, its sides have nothing of their own
    c.fillStyle = paper; c.fillRect(0, 0, WIDTH, HEIGHT);
    const data = c.createImageData(image.width, image.height);
    data.data.set(image.pixels);
    c.putImageData(data, Math.round((WIDTH - image.width) / 2), 0); // the page cuts its stills at the sides too
    return Buffer.from(c.getImageData(0, 0, WIDTH, HEIGHT).data);
  };
  return { ...plan, next(s) {
    if (!plan.live) return pixels(it.svg({ theme, ...plan.at(s) }, box));
    if (!shown) { shown = it.mount(el, { theme, ...plan.at(0) }, box); go(); } else { shown.update({ theme, ...plan.at(s) }); now += 1000 / FPS; go(); }
    return pixels(el.innerHTML);
  } };
}

/** The Joule Box: the large moka pot brews, in real time, with squares of half a centimetre, 3 pixels wide. It is drawn as its page draws it, without a brush and sensors.
 *  The clip starts near the end, with the upper pot about half full, and after the last picture goes back to when the coffee starts to come. A step takes about a tenth of a second,
 *  so one run does for both themes. */
const brewed = (() => {
  let all = null;
  const from = 12, still = 19.5, end = 21;
  return () => all ??= (() => {
    const run = start("moka", { W: 160, H: 100, fine: 2, seed: 1 }), pictures = new Map(), n = (t) => Math.round(t * FPS), { box } = run;
    for (let k = n(from); k <= n(end); k++) {
      while (box.t < k / FPS - 1e-9) run.step();
      const its = {};
      for (const theme of ["dark", "light"]) {
        const px = new Uint8ClampedArray(4 * box.w * box.h), hot = paint(box, px, "matter", dressing(looks.plain[theme]), theme === "light"), glow = hot ? new Uint8ClampedArray(px.length) : null;
        if (hot) halo(box, glow);
        its[theme] = { px, glow };
      }
      pictures.set(k, its);
    }
    return { w: box.w, h: box.h, at: (t) => pictures.get(Math.min(n(end), Math.max(n(from), n(t)))), from, still, end };
  })();
})();
function jouleBox(theme) {
  const { w, h, at, from, still, end } = brewed(), light = theme === "light", look = looks.plain[theme], cut = end - still;
  return { seconds: end - from, cut, next(s) {
    const { px, glow } = at(s < cut ? still + s : from + s - cut)[theme];
    const sheet = createCanvas(WIDTH, HEIGHT), c = sheet.getContext("2d"), small = createCanvas(w, h), s2 = small.getContext("2d"), put = (its) => { const data = s2.createImageData(w, h); data.data.set(its); s2.putImageData(data, 0, 0); };
    c.fillStyle = look.paper; c.fillRect(0, 0, WIDTH, HEIGHT);
    look.skin?.paper(c, look, { width: WIDTH, height: HEIGHT, left: 0, low: 0, cell: 0.1, scale: 100 * WIDTH / 160, grid: true });
    put(px);
    c.imageSmoothingEnabled = false;
    c.drawImage(small, 0, 0, WIDTH, HEIGHT);
    if (glow) { // the soft glow round what is hot
      put(glow);
      c.imageSmoothingEnabled = true;
      c.globalCompositeOperation = "lighter";
      let last = small, [wide, high] = [w, h];
      for (const strength of [0.5, 0.55, 0.6, 0.5]) {
        const half = createCanvas(wide /= 2, high /= 2);
        half.getContext("2d").drawImage(last, 0, 0, wide, high);
        c.globalAlpha = strength * (light ? 0.4 : 1);
        c.drawImage(half, 0, 0, WIDTH, HEIGHT);
        last = half;
      }
    }
    return Buffer.from(c.getImageData(0, 0, WIDTH, HEIGHT).data);
  } };
}

// --- the files --------------------------------------------------------------------------------------------------------
function encoder(file, ...options) {
  const it = spawn("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${WIDTH}x${HEIGHT}`, "-r", String(FPS), "-i", "-", ...options, file], { stdio: ["pipe", "inherit", "inherit"] });
  const closed = new Promise((done, fail) => { it.on("error", fail); it.on("close", (code) => (code ? fail(new Error(`ffmpeg stopped with ${code}`)) : done())); });
  return { add: (picture) => new Promise((done) => (it.stdin.write(picture) ? done() : it.stdin.once("drain", done))), end: () => (it.stdin.end(), closed) };
}
const mixed = (a, b, part) => { const c = Buffer.allocUnsafe(a.length); for (let k = 0; k < c.length; k++) c[k] = a[k] + (b[k] - a[k]) * part + 0.5; return c; };
const SQUEEZE = { ising: 34, lattice: 33, "joule-box": 33 }; // grids of squares that all change need more of it

mkdirSync(out, { recursive: true });
for (const name of asked.length ? asked : [...labs.map((it) => it.name), "joule-box"]) for (const theme of ["dark", "light"]) {
  const { seconds, cut, fade, next } = name === "joule-box" ? jouleBox(theme) : lab(name, theme);
  const n = Math.round(seconds * FPS), back = cut === undefined ? Infinity : Math.round(cut * FPS);
  const film = encoder(join(out, `${name}-${theme}.mp4`), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slower", "-crf", String(SQUEEZE[name] ?? 27), "-refs", "4",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "iec61966-2-1", "-color_range", "tv", "-movflags", "+faststart");
  let first, last;
  for (let i = 0; i < n; i++) {
    let picture = next(i < back ? i / FPS : cut + (i - back) / FPS);
    if (i === back - 1) last = picture;
    if (i >= back && i < back + BLEND) picture = mixed(last, picture, (i - back + 1) / (BLEND + 1));
    if (fade && i >= n - fade) picture = mixed(picture, first, (i - n + fade + 1) / (fade + 1));
    if (!i) {
      first = picture;
      const still = encoder(join(out, `${name}-${theme}.webp`), "-frames:v", "1", "-vf", "scale=480:300:flags=lanczos", "-pix_fmt", "yuv420p", "-c:v", "libwebp", "-quality", "82", "-compression_level", "6");
      await still.add(picture);
      await still.end();
    }
    await film.add(picture);
  }
  await film.end();
  console.log(`${name}-${theme}: ${(n / FPS).toFixed(1)} s`);
}
