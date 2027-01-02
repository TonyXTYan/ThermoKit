// What the Joule Box can start from. Each scene builds itself in an empty box, and draws nothing.
//
//   name, title       in the address and in the menu
//   try               one line: what to do, or to look for
//   box               options of new JouleBox, on top of the usual ones
//   build(box, S)     S is the size of the inside in squares, { w, h }, and c, the middle column. It fits any size from LEAST to MOST
//   taps              what keeps running in: { x, y, w, kind, T, every, total, after }, in squares and steps; or a function of S that gives them
//   group, dim        where it stands among the pictures of all scenes, and whether it is shown in a dark room, since something glows
//   probes            squares to follow on the graph, [x, squares above the floor]; or a function of S
//   gauges            the same for pressure sensors
//   lights            a match at the start: { x0, x1, up, steps }; `fire` marks the scenes in which something burns
//   least             the smallest box that it fits in, where that is less than LEAST
//   squares, fine     the size of the box and of its squares that suit it best, where that isn't the usual: see labs/joule-box/settings.js
//   large             the same scene as it is drawn in a large box, of `from` cm² or more: its own build, plate, probes, gauges and until. `exact` in either
//                     says that build gets the squares as they will be, with `fine` as its third argument, and not squares of 1 cm that are cut afterwards
//   volts             between the electrodes
//   until             s on the heat clock after which the plate and the heaters go off, or a function of the box, S and `fine` that says when
//   foresee(box)      what a formula says the end will be, from the start: { words, T }, or T and `to` for a range

import { JouleBox } from "./joule-box.js";
import { WALL, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, PLATE, DRYICE, ETHANOL, WOOD, COFFEE, SIEVE, ROCKET, MAGNESIUM, CATHODE, ANODE, H2, ATM, matter, energy, boilingPoint, vapourPressure } from "./joule-data.js";

export const SIZE = { W: 128, H: 80 };
/** The smallest and the largest box, in squares of 1 cm, that every scene fits in. */
export const LEAST = { W: 80, H: 72 }, MOST = { W: 240, H: 160 };
/** How many squares, { W, H }, make a box of the shape of a picture of `width` by `height`, with about `squares` of them in all. `least` is what the scene needs. */
export function fitBox(width, height, squares = SIZE.W * SIZE.H, least = LEAST) {
  const shape = width / height, clip = (n, side) => Math.round(Math.min(MOST[side], Math.max(least[side], n)));
  let W = clip(Math.sqrt(squares * shape), "W");
  const H = clip(W / shape, "H");
  W = clip(H * shape, "W");
  return { W, H };
}

const C = (t) => t + 273.15;

/** The large moka pot is 100 units high, on a plate in a box of S. How many cm a unit is, and what is at x units right of its middle and y above the floor. */
const potUnit = ({ w, h }) => Math.min((h - 3) / 100, (w - 4) / 80);
/** Where places on it are in the box, in cm: [x, up]. */
const onPot = (S, its) => its.map(([x, y]) => [Math.floor(S.c + x * potUnit(S)), Math.floor(y * potUnit(S))]);
const between = (y, y0, y1, a, b) => a + (b - a) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
function pot(x, y) {
  const r = Math.abs(x), lower = between(y, 5, 50, 25, 18), upper = between(y, 50, 92, 18, 23);
  if (y < 2) return r < 28 ? PLATE : 0;
  // The column in the upper pot: up through its floor, with a cap, and an opening on each side under that.
  if (y > 52 && y < 85 && r < 3.4) return y > 83 || (r > 1.7 && !(y > 77)) ? IRON : 0;
  if (y > 47 && y < 53 && r < upper) return r < between(y, 47.5, 51.5, 13, 1.7) ? 0 : IRON;                            // its floor, over a dome where the coffee gathers
  if (y < 50) {                                                                                                       // the boiler
    if (y < 4) return r < 27.2 ? COPPER : 0;                                                                          // with a base that spreads the heat
    if (r > lower) return r < lower + 2.2 ? IRON : x > 0 && r < lower + 4.5 && Math.abs(y - 32) < 1.6 ? COPPER : 0;      // and its valve, which stays shut
    if (y > 37 && r > 14) return r < 15.7 || y > 45 ? IRON : 0;                                                       // the basket, and the ring that it hangs from
    if (y > 37) return y < 38.5 || y > 45.5 ? SIEVE : COFFEE;
    const tube = between(y, 30, 37, 1.7, 14);                                                                         // the funnel under it
    if (y > 7 && r > tube && r < Math.min(tube + (y > 30 ? 2.8 : 1.7), 15.7)) return IRON;
    return y < 24 ? WATER : 0;
  }
  if (y > 92) return r < between(y, 92, 97, 26, 4) && r > between(y, 92, 95, 23, 0) && y < 97 ? IRON : y > 97 && r < 2.5 && y < 100 ? WOOD : 0;   // the lid and its knob
  if (x < 0 && y > 83) return r > between(y, 83, 92, 21.9, 29) && r < between(y, 83, 92, 24.1, 31.2) ? IRON : 0;              // the spout, open under the lid
  if (r > upper && r < upper + 2.2) return IRON;
  if (x > upper && x < 40 && y > 56 && y < 90 && (y > 86 || x > 36)) return x > 27 ? WOOD : IRON;                              // the handle
  return 0;
}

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

export const groups = ["Wild", "Fire", "Chemistry", "Steam and pressure", "Heat", "Your own"];
export const scenes = [
  {
    name: "lava", group: "Wild", dim: true, title: "Lava meets ice", try: "Lava at 1200 °C runs into an icy sea. It freezes black, and the sea boils where they touch.",
    build(box, { w, h }) {
      for (let x = 0; x < w; x++) {
        const u = x * 128 / w, top = u < 40 ? h - 40 + Math.round(u * 0.35) : u < 62 ? h - 26 + Math.round((u - 40) * 0.95) : h - 5 - Math.round(3 * Math.sin((u - 60) / 14) ** 2);
        box.fill(x, top, x + 1, h, STONE, C(20));
      }
      for (let x = Math.round(44 * w / 128); x < w; x++) for (let y = h - 22; y < h; y++) if (!box.mat[box.at(x, y)]) box.put(box.at(x, y), WATER, C(3));
      for (const [u, y, a, b] of [[70, h - 27, 14, 6], [92, h - 29, 18, 8], [114, h - 26, 12, 5]]) { const x = Math.round(u * w / 128); box.fill(x, y, x + Math.round(a * Math.min(w / 128, 1)), y + b, WATER, C(-15)); }
    },
    box: { calm: 100 },
    taps: ({ w, h }) => [{ x: 0, y: h - 43, w: 4, kind: STONE, T: C(1200), every: 3, total: Math.round(900 * w / 128) }],
  },
  {
    name: "melt", group: "Heat", title: "Ice in warm water", try: "How warm will it end? The line on the graph is what the heat capacities and the latent heat of ice give.",
    box: { open: false, heatRate: 120 },
    build(box, { w, h }) {
      box.fill(0, h - 34, w, h, WATER, C(60));
      box.fill(Math.round(w * 0.266), h - 60, Math.round(w * 0.734), h - 40, WATER, C(-20));
    },
    probes: ({ c }) => [[c, 14], [12, 6]], foresee: (box) => ({ words: "Even temperature", T: evened(box) }),
  },
  {
    name: "kettle", group: "Steam and pressure", title: "Ice, water, steam", try: "The plate gives the same heat all along. Watch the thermometer stop at 0 °C, and again at 100 °C.",
    box: { heatRate: 60 }, plate: 3000,
    build(box, { h, c }) {
      box.fill(c - 18, h - 3, c + 18, h, PLATE, C(-10));
      box.fill(c - 20, h - 40, c - 18, h, WALL); box.fill(c + 18, h - 40, c + 20, h, WALL);
      box.fill(c - 18, h - 15, c + 18, h - 3, WATER, C(-10));
    },
    probes: ({ c }) => [[c, 8]],
  },
  {
    name: "race", group: "Heat", title: "Which rod wins?", try: "Four rods stand on the same hot plate, with ice on top. Guess which one melts its ice first.",
    box: { heatRate: 120 }, plate: ({ w }) => 125 * w,
    build(box, { w, h }) {
      box.fill(4, h - 4, w - 4, h, PLATE, C(20));
      [COPPER, IRON, STONE, GLASS].forEach((kind, n) => {
        const half = w < 112 ? 5 : 8, x = Math.round(w * (n + 0.5) / 4), rod = w < 112 ? 3 : 4;
        box.fill(x - rod, h - 34, x + rod, h - 4, kind, C(20));
        box.fill(x - half, h - 36, x + half, h - 34, kind, C(20));
        box.fill(x - half - 2, h - 44, x - half, h - 34, kind, C(20)); box.fill(x + half, h - 44, x + half + 2, h - 34, kind, C(20)); // a cup, so none falls off
        box.fill(x - half, h - 43, x + half, h - 36, WATER, C(-5));
      });
    },
    probes: ({ w }) => [0, 1, 2, 3].map((n) => [Math.round(w * (n + 0.5) / 4), 34]),
  },
  {
    name: "pond", group: "Heat", title: "Why ponds freeze from the top", try: "Water is densest at 4 °C. So the coldest water ends up on top, and the fish at the bottom stay at 4 °C.",
    box: { T0: C(-30), heatRate: 2400 },
    build(box, { w, h }) {
      for (let x = 0; x < w; x++) box.fill(x, h - 6 - Math.round(24 * Math.abs(2 * x / w - 1) ** 3), x + 1, h, STONE, C(5));
      for (let x = 0; x < w; x++) for (let y = h - 26; y < h; y++) if (!box.mat[box.at(x, y)]) box.put(box.at(x, y), WATER, C(7));
    },
    probes: ({ c }) => [[c, 7], [c, 24]], look: "heat",
  },
  {
    name: "quench", group: "Wild", dim: true, title: "Red-hot iron in a bucket", try: "A steam film keeps the water off the iron at first. Then it lets go.",
    build(box, { h, c }) {
      tray(box, c - 28, c + 28, h - 42, h - 2);
      box.fill(c - 28, h - 32, c + 28, h - 2, WATER, C(20));
      box.disc(c, h - 58, 9, IRON, C(1100));
      box.piece(c - 14, h - 70, c + 16, h - 46);
    },
    probes: ({ c }) => [[c, 5]],
  },
  {
    name: "hourglass", group: "Heat", title: "Hourglass", try: "Dry sand rests at about 34°. Pour some more, or warm it: the heat stays where it is, because sand hardly conducts.",
    build(box, { w, h, c }) {
      const wide = Math.min(Math.round(h * 0.325), c - 6);
      for (let y = 0; y < h; y++) {
        const half = 3 + Math.round(wide * Math.abs(2 * y / h - 1) ** 1.2);
        box.fill(c - half - 2, y, c - half, y + 1, GLASS); box.fill(c + half, y, c + half + 2, y + 1, GLASS);
        if (y > 8 && y < h / 2 - 2) box.fill(c - half, y, c + half, y + 1, SAND);
      }
    },
  },
  {
    name: "foundry", group: "Heat", title: "Casting lead", try: "Lead melts at 327 °C. Draw a mould of your own out of stone, and pour.",
    build(box, { h, c }) {
      box.fill(c - 34, h - 24, c + 34, h, STONE);
      box.disc(c, h - 24, 14, 0);
      box.fill(c - 24, h - 24, c - 18, h - 8, 0); box.fill(c + 18, h - 24, c + 24, h - 8, 0);
    },
    taps: ({ h, c }) => [{ x: c - 3, y: h - 76 < 0 ? 0 : h - 76, w: 5, kind: LEAD, T: C(420), every: 5, total: 420 }],
  },
  {
    name: "nitrogen", group: "Wild", title: "Liquid nitrogen on a pond", try: "It boils at −196 °C. The white cloud isn’t nitrogen. It is water from the air, frozen out as mist.",
    box: { humidity: 0.8 },
    build(box, { w, h }) {
      const x0 = Math.round(w * 0.172), x1 = w - x0;
      tray(box, x0, x1, h - 34, h - 2);
      box.fill(x0, h - 24, x1, h - 2, WATER, C(20));
    },
    taps: ({ h, c }) => [{ x: c - 4, y: Math.max(h - 77, 0), w: 8, kind: NITROGEN, T: 77, every: 6, total: 420 }],
  },
  {
    name: "cooker", group: "Steam and pressure", title: "Sealed pot", try: "Nothing can get out of this glass pot. Its water won’t boil at 100 °C, but the glass has a limit. Stand back.",
    box: { heatRate: 60 }, plate: 4000,
    build(box, { h, c }) {
      box.fill(c - 18, h - 34, c + 18, h, GLASS);
      box.fill(c - 16, h - 32, c + 16, h - 3, 0);
      box.fill(c - 16, h - 3, c + 16, h, PLATE, C(20));
      box.fill(c - 16, h - 10, c + 16, h - 3, WATER, C(20));
    },
    probes: ({ c }) => [[c, 7]], gauges: ({ c }) => [[c, 20]],
    // The glass gives way at `brittle` for each centimetre. If steam filled the pot as fast as it could, steam and the warm air together
    // would get there first. But steam keeps turning to water on the cooler glass, and then the water has to boil at that pressure.
    foresee: (box) => {
      const limit = matter[GLASS].brittle * 2 + ATM, to = boilingPoint(matter[WATER], limit);
      let low = 300, high = to;
      for (let n = 0; n < 50; n++) { const T = (low + high) / 2; if (vapourPressure(matter[WATER], T) + ATM * T / box.T0 > limit) high = T; else low = T; }
      return { words: "The glass should burst with the water at", T: low, to };
    },
  },
  {
name: "moka", group: "Steam and pressure", title: "Moka pot", try: "Warm air and vapour push the water up the funnel and through the coffee. The finer or deeper the grounds, the more pressure that takes. It comes off the heat as soon as the coffee starts to come. With Box at Large there is a bigger pot, in more detail.",
    box: { heatRate: 30 }, plate: 5000, least: { W: 52, H: 66 }, squares: "few", fine: 2,
    build(box, { h, c }) {
      const up = (x0, y0, x1, y1, kind, ...more) => box.fill(c + x0, h - y1, c + x1, h - y0, kind, ...more); // from y0 to y1 above the floor
      const half = (y) => Math.round(y <= 35 ? 17 - 5 * (y - 2) / 33 : 12 + 4 * (y - 35) / 28);
      for (let y = 2; y < 64; y++) {
        const n = half(y), lip = Math.max(0, y - 59); // the lip that it pours over
        up(-n - 2 - lip, y, -n - lip, y + 1, IRON); up(n, y, n + 2, y + 1, IRON);
        if (y < 17) up(-n, y, n, y + 1, WATER, C(20));
      }
      up(half(59) + 2, 57, 24, 59, IRON); up(22, 41, 24, 57, IRON); // the handle
      up(-half(0) - 2, 0, half(0) + 2, 2, PLATE, C(20));
      up(-2, 4, 2, 23, IRON); up(-1, 4, 1, 17, WATER, C(20)); up(-1, 17, 1, 23, 0);    // the funnel
      up(-11, 22, -1, 35, IRON); up(1, 22, 11, 35, IRON); up(-9, 23, 9, 33, 0);        // the basket in its neck
      up(-half(35), 32, -9, 35, IRON); up(9, 32, half(35), 35, IRON); up(-9, 33, -1, 35, IRON); up(1, 33, 9, 35, IRON); // the floor of the upper pot
      up(-9, 24, 9, 25, SIEVE, C(20)); up(-9, 25, 9, 31, COFFEE, C(20), { loose: false }); up(-9, 31, 9, 32, SIEVE, C(20));
      up(-2, 35, 2, 54, IRON); up(-1, 33, 1, 54, 0);                                    // the column
    },
    probes: ({ c }) => [[c - 9, 8], [c - 5, 28], [c - 8, 37]], gauges: ({ c }) => [[c - 13, 24], [c, 23]],
    // When the first quarter of a kilogram has come over the top. A time would depend on the size of the squares: with smaller ones it starts later.
    until(box, { h, c }, fine) {
      let kg = 0;
      for (let y = (h - 63) * fine; y < (h - 35) * fine; y++) for (let x = (c - 16) * fine; x < (c + 16) * fine; x++) if (x < (c - 2) * fine || x >= (c + 2) * fine) { const i = box.at(x, y); if (box.mat[i] === WATER) kg += box.m[i]; }
      return kg > 0.25;
    },
    // The same pot, larger and with all its parts. Its water, its grounds and its plate grow with its size.
    large: {
      try: "The same as in the usual pot, with more squares along every length. It starts with hot water, at 90 °C, and comes off the heat as soon as the coffee starts to come. Look at its strength in the cup, square by square: the first coffee is by far the strongest.",
      from: 11000, exact: true, plate: (S) => Math.min(20, Math.round(5 * potUnit(S) ** 2)) * 1000,
      build(box, S, fine) {
        const u = potUnit(S) * fine;
        for (let y = 0; y < box.h; y++) for (let x = 0; x < box.w; x++) {
          const kind = pot((x + 0.5 - S.c * fine) / u, (box.h - y - 0.5) / u);
          if (kind) box.put(box.at(x, y), kind, C(kind === WATER ? 90 : 20), kind === WATER ? {} : { loose: false });
        }
      },
      probes: (S) => onPot(S, [[-14, 12], [-6, 42], [-12, 55]]), gauges: (S) => onPot(S, [[-16, 34], [0, 34]]),
      until(box, S, fine) {
        const u = potUnit(S) * fine;
        let kg = 0;
        for (let y = Math.round(box.h - 92 * u); y < box.h - 53 * u; y++) for (let x = Math.round(S.c * fine - 24 * u); x < S.c * fine + 24 * u; x++) if (Math.abs(x + 0.5 - S.c * fine) > 3.4 * u) { const i = box.at(x, y); if (box.mat[i] === WATER) kg += box.m[i]; }
        return kg > 0.5 * potUnit(S) ** 2;
      },
    },
  },
  {
    name: "lids", group: "Steam and pressure", title: "Same heat, two boxes", try: "The same air in both boxes gets the same heat. One lid is fixed, the other can rise. Which air gets hotter, and by how much?",
    box: { heatRate: 1 }, plate: 80,
    build(box, { h, c }) {
      const gap = c < 46 ? 1 : 8, xs = [c - gap - 36, c + gap];
      for (const x of xs) { box.fill(x, h - 66, x + 2, h, WALL); box.fill(x + 34, h - 66, x + 36, h, WALL); }
      box.fill(xs[0] + 2, h - 32, xs[0] + 34, h - 30, WALL);
      box.addLid(xs[1] + 2, xs[1] + 34, h - 30, 100);
      for (const x of [xs[0] + 2, xs[1] + 2]) { const its = []; for (let y = h - 3; y < h - 1; y++) for (let c = x; c < x + 32; c++) its.push(box.at(c, y)); box.addHeater(its, 0.5); }
    },
    probes: ({ c }) => { const gap = c < 46 ? 1 : 8; return [[c - gap - 18, 16], [c + gap + 18, 16]]; }, gauges: ({ c }) => { const gap = c < 46 ? 1 : 8; return [[c - gap - 18, 22], [c + gap + 18, 22]]; }, until: 30,
  },
  {
    name: "weight", group: "Steam and pressure", title: "Steam lifts a weight", try: "The heavier the lid, the hotter the water gets before steam can lift it. Change the weight, or cool the plate to bring it down. Once it is stopped at the top, the pressure climbs instead.",
    box: { heatRate: 10 }, plate: 3000,
    build(box, { h, c }) {
      box.fill(c - 18, 2, c - 16, h, WALL); box.fill(c + 16, 2, c + 18, h, WALL);
      box.fill(c - 16, h - 1, c + 16, h, PLATE, C(100));
      box.fill(c - 16, h - 5, c + 16, h - 1, WATER, C(100));
      box.addLid(c - 16, c + 16, h - 8, 1e5);
    },
    probes: ({ c }) => [[c, 3]], gauges: ({ c }) => [[c + 8, 6]],
    foresee: (box) => ({ words: "Water boils under this lid at", T: boilingPoint(matter[WATER], box.lids[0].load + ATM) }),
  },
  {
    name: "bottle", group: "Steam and pressure", title: "Dry ice in a bottle", try: "Dry ice never melts at this pressure, it turns straight to gas, 800 times larger. The bottle is closed.",
    build(box, { h, c }) {
      box.fill(c - 14, h - 40, c + 14, h, GLASS); box.fill(c - 13, h - 39, c + 13, h - 1, 0);
      box.fill(c - 13, h - 9, c + 13, h - 1, WATER, C(40));
      box.disc(c, h - 24, 4, DRYICE, 194);
    },
    probes: ({ c }) => [[c, 5], [c, 34]], gauges: ({ c }) => [[c + 6, 34]],
  },
  {
    name: "torch", group: "Fire", dim: true, fire: true, title: "A log that burns inside out", try: "Four boards with gaps between them. The gaps are chimneys, and boards that face each other keep each other hot. Block one, and see.",
    box: { heatRate: 2, seed: 3 },
    build(box, { h, c }) {
      box.fill(c - 9, h - 5, c + 10, h, STONE); box.fill(c - 7, h - 5, c + 8, h - 1, 0); box.fill(c - 7, h - 2, c + 8, h - 1, ETHANOL, C(70));
      for (let n = 0; n < 4; n++) box.fill(c - 6 + 4 * n, h - 36, c - 5 + 4 * n, h - 8, WOOD, C(110));
    },
    lights: ({ c }) => [{ x0: c - 6, x1: c + 7, up: 2, steps: 100 }], probes: ({ c }) => [[c - 2, 12], [c - 2, 30]],
  },
  {
    name: "balloon", group: "Fire", dim: true, fire: true, title: "Hydrogen balloon", try: "Hydrogen is 14 times lighter than air, so it rises, up to a red-hot wire. It burns to nothing but water.",
    box: { heatRate: 2 },
    build(box, { h, c }) {
      for (let y = h - 34; y < h - 6; y++) for (let x = c - 14; x < c + 15; x++) if (Math.hypot(x - c, y - (h - 20)) < 12) box.gas(box.at(x, y), { [H2]: 1 });
      box.fill(c - 5, h - 62, c + 6, h - 61, IRON, C(1000));
    },
    probes: ({ c }) => [[c, 50]],
  },
  {
    name: "jar", group: "Fire", dim: true, fire: true, title: "How long can it burn?", try: "Spirit burns under a closed glass. There is fuel for hours, but the air is all it gets. Lift it: rub out a hole at the bottom.",
    box: { heatRate: 2 },
    build(box, { h, c }) {
      box.fill(c - 20, h - 50, c + 20, h, GLASS); box.fill(c - 18, h - 48, c + 18, h, 0);
      box.fill(c - 8, h - 7, c + 8, h, STONE); box.fill(c - 7, h - 7, c + 7, h - 3, 0); box.fill(c - 7, h - 5, c + 7, h - 3, ETHANOL, C(60));
    },
    lights: ({ c }) => [{ x0: c - 6, x1: c + 6, up: 5, steps: 100 }], probes: ({ c }) => [[c, 20], [c + 14, 4]],
  },
  {
    name: "fireworks", group: "Chemistry", dim: true, fire: true, title: "Fireworks", try: "Each rocket burns without air, since it brings its own oxygen. Its stars come in five colours. Draw some more, and light them with Fire.",
    box: { heatRate: 2, seed: 5 },
    build(box, { w, h }) { box.fill(0, h - 2, w, h, STONE, C(20)); },
    taps: ({ w, h }) => [[0.5, 330, 12], [0.28, 330, 50], [0.72, 330, 95], [0.4, 330, 150], [0.62, 330, 180], [0.16, 330, 230], [0.84, 330, 275]].map(([x, every, after]) => ({ x: Math.round(w * x), y: h - 3, w: 1, kind: ROCKET, T: C(450), every, after, total: 40 })),
  },
  {
    name: "electrolysis", group: "Chemistry", title: "Splitting water", try: "The current takes water apart. Which tube fills twice as fast, and why? Then open the top of each with the Eraser, and hold Fire to the gas.",
    box: { heatRate: 120 }, volts: 40, probes: ({ c }) => [[c, 10]],
    build(box, { h, c }) {
      tray(box, c - 36, c + 36, h - 38, h - 2, GLASS);
      box.fill(c - 36, h - 28, c + 36, h - 2, WATER, C(20));
      for (const [x, kind] of [[c - 13, CATHODE], [c + 13, ANODE]]) { // a tube over each electrode, full of water, and open at the bottom. The foot of the electrode is under glass, so that no gas comes outside
        box.fill(x - 6, h - 58, x + 6, h - 8, GLASS, C(20));
        box.fill(x - 4, h - 56, x + 4, h - 8, WATER, C(20));
        box.fill(x - 1, h - 24, x + 1, h - 13, kind, C(20));
        box.fill(x - 1, h - 13, x + 1, h - 2, GLASS, C(20));
      }
    },
  },
  {
    name: "magnesium", group: "Chemistry", dim: true, fire: true, title: "Burning magnesium", try: "It burns white, at far over 2000 °C, and what is left of it is white smoke: magnesium oxide. Show Oxygen to see what it takes.",
    box: { heatRate: 4 },
    build(box, { h, c }) {
      box.fill(c - 20, h - 4, c + 20, h, STONE, C(20));
      box.fill(c, h - 30, c + 1, h - 4, MAGNESIUM, C(20));
      box.fill(c, h - 31, c + 1, h - 28, MAGNESIUM, C(900));
    },
    probes: ({ c }) => [[c, 30], [c, 45]],
  },
  { name: "empty", group: "Your own", title: "An empty box", try: "Build something of your own. Every square you add brings its real mass and heat.", build() {} },
];

/** What the lab opens with, and what an unknown name leads to. The order of the scenes is only how they stand in the gallery. */
export const OPENS = "moka";
/** The scene of that name, or the one that the lab opens with. */
export const sceneOf = (name) => scenes.find((it) => it.name === name) ?? scenes.find((it) => it.name === OPENS);

const given = (it, S) => (typeof it === "function" ? it(S) : it) ?? [];

/**
 * A box with a scene in it, ready to run. `set` changes the options: heatRate, open, seed. `fine` cuts each square of 1 cm into that many
 * across and down. Scenes are laid out in centimetres, so W, H, taps, lights, probes and gauges all stay in those.
 */
export function start(name, { fine = 1, ...set } = {}) {
  const usual = sceneOf(name), { W, H } = { ...SIZE, ...usual.box, ...set }, S = { w: W, h: H, c: W >> 1 };
  const scene = usual.large && W * H >= usual.large.from ? { ...usual, ...usual.large } : usual, cut = scene.exact ? fine : 1;
  let box = new JouleBox({ ...scene.box, ...set, W: W * cut, H: H * cut, dx: 0.01 / cut });
  scene.build(box, S, fine);
  box.platePower = typeof scene.plate === "function" ? scene.plate(S) : scene.plate ?? 0;
  box.volts = scene.volts ?? 0;
  for (let i = 0; i < box.N; i++) if (!box.out[i]) box.settle(i);
  if (fine > cut) box = box.refined(fine); else box.begin();
  box.spent = false; // whether the heat has been turned off for good. In the box, so that a box that is put back knows it
  const taps = given(scene.taps, S).map((tap) => ({ ...tap, left: tap.total })), lights = given(scene.lights, S), part = 1 / fine ** 2;
  const within = (x, y, what) => { for (let b = 0; b < fine; b++) for (let a = 0; a < fine; a++) what(box.at(x * fine + a, y * fine + b)); }; // the squares of a square centimetre
  return {
    scene, box, fine, taps, probes: given(scene.probes, S), gauges: given(scene.gauges, S), foreseen: scene.foresee?.(box) ?? null,
    step() {
      for (const tap of taps) if (tap.left > 0 && box.steps % tap.every === (tap.after ?? 0)) for (let x = tap.x; x < tap.x + tap.w && tap.left > 0; x++) within(x, tap.y, (i) => {
        if (!box.mat[i]) { box.put(i, tap.kind, tap.T, { loose: true }); tap.left -= part; }
      });
      for (const { x0, x1, up, steps } of lights) if (box.steps < steps) for (let x = x0; x < x1; x++) within(x, S.h - 1 - up, (i) => {
        if (!box.mat[i] && box.T[i] < 1500) box.warm(i, 0.3 * part);
      });
      if (scene.until && !box.spent && (typeof scene.until === "number" ? box.heatTime > scene.until : box.steps % 8 === 0 && scene.until(box, S, fine))) { box.spent = true; box.platePower = 0; }
      box.step();
    },
  };
}
