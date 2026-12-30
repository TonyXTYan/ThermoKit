// What the Joule Box can start from. Each scene builds itself in an empty box, and draws nothing.
//
//   name, title       in the address and in the menu
//   try               one line: what to do, or to look for
//   box               options of new JouleBox, on top of the usual ones
//   build(box, S)     S is the size of the inside in squares, { w, h }
//   taps              what keeps running in: { x, y, w, kind, T, every, total }, in squares and steps
//   until             s on the heat clock after which the plate and the heaters go off
//   foresee(box)      what a formula says the end will be, from the start: { words, T }

import { JouleBox } from "./joule-box.js";
import { WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, PLATE, DRYICE, ATM, matter, energy, boilingPoint, vapourPressure } from "./joule-data.js";

export const SIZE = { W: 128, H: 80 };
const C = (t) => t + 273.15;

/** The temperature at which everything in a closed box has as much energy as it has now, once it has evened out. */
export function evened(box) {
  // Bisection on the energy that the same stuff would have at one temperature. Vapour is left as it is.
  let U = 0;
  for (let i = 0; i < box.N; i++) if (!box.out[i]) U += box.U[i];
  const at = (T) => {
    let u = 0;
    for (let i = 0; i < box.N; i++) if (!box.out[i]) {
      for (const k of box.kinds) u += box.g[k][i] * (box.gasTable.e[k] + box.gasTable.a[k] * T + box.gasTable.b[k] * T * T / 2);
      const it = matter[box.mat[i]];
      if (it && !it.inert) u += box.m[i] * energy(it.liquid && (!it.solid || T >= it.Tm) ? it.liquid : it.solid ?? it.liquid, T);
    }
    return u;
  };
  let low = 60, high = 4000;
  for (let n = 0; n < 60; n++) { const T = (low + high) / 2; if (at(T) > U) high = T; else low = T; }
  return (low + high) / 2;
}

const tray = (box, x0, x1, y0, y1, kind = WALL, thick = 2) => { // a pot with an open top
  box.fill(x0 - thick, y0, x0, y1 + thick, kind); box.fill(x1, y0, x1 + thick, y1 + thick, kind);
  box.fill(x0, y1, x1, y1 + thick, kind);
};

export const scenes = [
  {
    name: "lava", title: "Lava meets ice", try: "Lava at 1200 °C runs into an icy sea. It freezes black, and the sea boils where they touch.",
    build(box, { w, h }) {
      for (let x = 0; x < w; x++) {
        const top = x < 40 ? h - 40 + Math.round(x * 0.35) : x < 62 ? h - 26 + Math.round((x - 40) * 0.95) : h - 5 - Math.round(3 * Math.sin((x - 60) / 14) ** 2);
        box.fill(x, top, x + 1, h, STONE, C(20));
      }
      for (let x = 44; x < w; x++) for (let y = h - 22; y < h; y++) if (!box.mat[box.at(x, y)]) box.put(box.at(x, y), WATER, C(3));
      for (const [x, y, a, b] of [[70, h - 27, 14, 6], [92, h - 29, 18, 8], [114, h - 26, 12, 5]]) box.fill(x, y, x + a, y + b, WATER, C(-15));
    },
    box: { calm: 100 },
    taps: [{ x: 0, y: 37, w: 4, kind: STONE, T: C(1200), every: 3, total: 900 }],
  },
  {
    name: "melt", title: "Ice in warm water", try: "How warm will it end? The line on the graph is what the heat capacities and the latent heat of ice give.",
    box: { open: false, heatRate: 120 },
    build(box, { w, h }) {
      box.fill(0, h - 34, w, h, WATER, C(60));
      box.fill(34, h - 60, 94, h - 40, WATER, C(-20));
    },
    probes: [[64, 14], [12, 6]], foresee: (box) => ({ words: "Even temperature", T: evened(box) }),
  },
  {
    name: "kettle", title: "Ice, water, steam", try: "The plate gives the same heat all along. Watch the thermometer stop at 0 °C, and again at 100 °C.",
    box: { heatRate: 60 }, plate: 3000,
    build(box, { w, h }) {
      box.fill(46, h - 3, 82, h, PLATE, C(-10));
      box.fill(44, h - 40, 46, h, WALL); box.fill(82, h - 40, 84, h, WALL);
      box.fill(46, h - 15, 82, h - 3, WATER, C(-10));
    },
    probes: [[64, 8]],
  },
  {
    name: "race", title: "Which rod wins?", try: "Four rods stand on the same hot plate, with ice on top. Guess which one melts its ice first.",
    box: { heatRate: 120 }, plate: 16000,
    build(box, { w, h }) {
      box.fill(4, h - 4, w - 4, h, PLATE, C(20));
      [COPPER, IRON, STONE, GLASS].forEach((kind, n) => {
        const x = 12 + n * 28;
        box.fill(x, h - 34, x + 8, h - 4, kind, C(20));
        box.fill(x - 4, h - 36, x + 12, h - 34, kind, C(20));
        box.fill(x - 6, h - 44, x - 4, h - 34, kind, C(20)); box.fill(x + 12, h - 44, x + 14, h - 34, kind, C(20)); // a cup, so none falls off
        box.fill(x - 4, h - 43, x + 12, h - 36, WATER, C(-5));
      });
    },
    probes: [[16, 34], [44, 34], [72, 34], [100, 34]],
  },
  {
    name: "pond", title: "Why ponds freeze from the top", try: "Water is densest at 4 °C. So the coldest water ends up on top, and the fish at the bottom stay at 4 °C.",
    box: { T0: C(-30), heatRate: 2400 },
    build(box, { w, h }) {
      for (let x = 0; x < w; x++) box.fill(x, h - 6 - Math.round(24 * Math.abs(2 * x / w - 1) ** 3), x + 1, h, STONE, C(5));
      for (let x = 0; x < w; x++) for (let y = h - 26; y < h; y++) if (!box.mat[box.at(x, y)]) box.put(box.at(x, y), WATER, C(7));
    },
    probes: [[64, 7], [64, 24]], look: "heat",
  },
  {
    name: "quench", title: "Red-hot iron in a bucket", try: "A steam film keeps the water off the iron at first. Then it lets go.",
    build(box, { w, h }) {
      tray(box, 36, 92, h - 42, h - 2);
      box.fill(36, h - 32, 92, h - 2, WATER, C(20));
      box.disc(64, 16, 9, IRON, C(1100));
      box.piece(50, 4, 80, 30);
    },
    probes: [[64, 5]],
  },
  {
    name: "hourglass", title: "Hourglass", try: "Dry sand rests at about 34°. Pour some more, or warm it: the heat stays where it is, because sand hardly conducts.",
    build(box, { w, h }) {
      for (let y = 0; y < h; y++) {
        const half = 3 + Math.round(26 * Math.abs(2 * y / h - 1) ** 1.2);
        box.fill(64 - half - 2, y, 64 - half, y + 1, GLASS); box.fill(64 + half, y, 64 + half + 2, y + 1, GLASS);
        if (y > 8 && y < h / 2 - 2) box.fill(64 - half, y, 64 + half, y + 1, SAND);
      }
    },
  },
  {
    name: "foundry", title: "Casting lead", try: "Lead melts at 327 °C. Draw a mould of your own out of stone, and pour.",
    build(box, { w, h }) {
      box.fill(30, h - 24, 98, h, STONE);
      box.disc(64, h - 24, 14, 0);
      box.fill(40, h - 24, 46, h - 8, 0); box.fill(82, h - 24, 88, h - 8, 0);
    },
    taps: [{ x: 61, y: 4, w: 5, kind: LEAD, T: C(420), every: 5, total: 420 }],
  },
  {
    name: "nitrogen", title: "Liquid nitrogen on a pond", try: "It boils at −196 °C. The white cloud isn’t nitrogen. It is water from the air, frozen out as mist.",
    box: { humidity: 0.8 },
    build(box, { w, h }) {
      tray(box, 22, 106, h - 34, h - 2);
      box.fill(22, h - 24, 106, h - 2, WATER, C(20));
    },
    taps: [{ x: 60, y: 3, w: 8, kind: NITROGEN, T: 77, every: 6, total: 420 }],
  },
  {
    name: "cooker", title: "Sealed pot", try: "Nothing can get out of this glass pot. Its water won’t boil at 100 °C, but the glass has a limit. Stand back.",
    box: { heatRate: 60 }, plate: 4000,
    build(box, { h }) {
      box.fill(46, h - 34, 82, h, GLASS);
      box.fill(48, h - 32, 80, h - 3, 0);
      box.fill(48, h - 3, 80, h, PLATE, C(20));
      box.fill(48, h - 10, 80, h - 3, WATER, C(20));
    },
    probes: [[64, 7]],
    // The glass gives way at `brittle` for each centimetre. Steam and the warmer air inside push against the air outside.
    foresee: (box) => {
      const limit = matter[GLASS].brittle * 2 + ATM;
      let low = 300, high = 600;
      for (let n = 0; n < 50; n++) { const T = (low + high) / 2; if (vapourPressure(matter[WATER], T) + ATM * T / box.T0 > limit) high = T; else low = T; }
      return { words: "The glass should burst with the water at", T: low };
    },
  },
  {
    name: "lids", title: "Same heat, two boxes", try: "The same air in both boxes gets the same heat. One lid is fixed, the other can rise. Which air gets hotter, and by how much?",
    box: { heatRate: 1 }, plate: 80,
    build(box, { h }) {
      for (const x of [20, 72]) { box.fill(x, h - 66, x + 2, h, WALL); box.fill(x + 34, h - 66, x + 36, h, WALL); }
      box.fill(22, h - 32, 54, h - 30, WALL);
      box.addLid(74, 106, h - 30, 100);
      for (const x of [22, 74]) { const its = []; for (let y = h - 3; y < h - 1; y++) for (let c = x; c < x + 32; c++) its.push(box.at(c, y)); box.addHeater(its, 0.5); }
    },
    probes: [[38, 16], [90, 16]], until: 30,
  },
  {
    name: "weight", title: "Steam lifts a weight", try: "The heavier the lid, the hotter the water gets before steam can lift it. Change the weight, or cool the plate to bring it down.",
    box: { heatRate: 10 }, plate: 3000,
    build(box, { h }) {
      box.fill(46, h - 78, 48, h, WALL); box.fill(80, h - 78, 82, h, WALL);
      box.fill(48, h - 1, 80, h, PLATE, C(100));
      box.fill(48, h - 5, 80, h - 1, WATER, C(100));
      box.addLid(48, 80, h - 8, 1e5);
    },
    probes: [[64, 3]],
    foresee: (box) => ({ words: "Water boils under this lid at", T: boilingPoint(matter[WATER], box.lids[0].load + ATM) }),
  },
  {
    name: "bottle", title: "Dry ice in a bottle", try: "Dry ice never melts at this pressure, it turns straight to gas, 800 times larger. The bottle is closed.",
    build(box, { h }) {
      box.fill(50, h - 40, 78, h, GLASS); box.fill(51, h - 39, 77, h - 1, 0);
      box.fill(51, h - 9, 77, h - 1, WATER, C(40));
      box.disc(64, h - 24, 4, DRYICE, 194);
    },
    probes: [[64, 5], [64, 34]],
  },
  { name: "empty", title: "An empty box", try: "Build something of your own. Every square you add brings its real mass and heat.", build() {} },
];

/** A box with a scene in it, ready to run. `set` changes the options: heatRate, open, seed. */
export function start(name, set = {}) {
  const scene = scenes.find((it) => it.name === name) ?? scenes[0];
  const box = new JouleBox({ ...SIZE, ...scene.box, ...set });
  scene.build(box, { w: box.w, h: box.h });
  box.platePower = scene.plate ?? 0;
  for (let i = 0; i < box.N; i++) if (!box.out[i]) box.settle(i);
  box.begin();
  let cold = false;
  const taps = (scene.taps ?? []).map((tap) => ({ ...tap, left: tap.total }));
  return {
    scene, box, taps, foreseen: scene.foresee?.(box) ?? null,
    step() {
      for (const tap of taps) if (tap.left > 0 && box.steps % tap.every === 0) for (let x = tap.x; x < tap.x + tap.w && tap.left > 0; x++) {
        const i = box.at(x, tap.y);
        if (!box.mat[i]) { box.put(i, tap.kind, tap.T, { loose: true }); tap.left--; }
      }
      if (scene.until && box.heatTime > scene.until && !cold) { cold = true; box.platePower = 0; }
      box.step();
    },
  };
}
