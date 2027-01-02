// Draws a Joule Box into pixels, one for each square. It takes any canvas, so a slide can use it as well as the lab.
import { blackbodyRGB } from "../../js/blackbody.js";
import { capacity } from "../../js/joule-bed.js";
import { matter, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, ETHANOL, WOOD, COAL, PLATE, SHARDS, WALL, LID, COFFEE, SIEVE, O2, ATM, H2, SPIRIT, WOODGAS, gases } from "../../js/joule-data.js";

const hex = (s) => [1, 3, 5].map((n) => parseInt(s.slice(n, n + 2), 16));
const LOOK = []; // solid, liquid, and how grainy
LOOK[WALL] = [hex("#4b4a57"), hex("#4b4a57"), 6];
LOOK[WATER] = [hex("#bfe3f2"), hex("#2f7fc4"), 9];
LOOK[SAND] = [hex("#dcb878"), hex("#e6d3a8"), 26];
LOOK[STONE] = [hex("#77706b"), hex("#5c4038"), 18];
LOOK[COPPER] = [hex("#c9743f"), hex("#d98d58"), 8];
LOOK[IRON] = [hex("#8d929b"), hex("#a5a9b0"), 8];
LOOK[LEAD] = [hex("#6d7486"), hex("#aab2c4"), 7];
LOOK[GLASS] = [hex("#9fc9c2"), hex("#b8ddd3"), 5];
LOOK[SHARDS] = [hex("#a9d1ca"), hex("#b8ddd3"), 40];
LOOK[NITROGEN] = [hex("#b9c8ff"), hex("#b9c8ff"), 8];
LOOK[DRYICE] = [hex("#eef2f7"), hex("#eef2f7"), 14];
LOOK[ETHANOL] = [hex("#a98bd0"), hex("#a98bd0"), 8];
LOOK[WOOD] = [hex("#a8803f"), hex("#a8803f"), 16];
LOOK[COAL] = [hex("#2c2a2e"), hex("#2c2a2e"), 18];
LOOK[LID] = [hex("#c9b26a"), hex("#c9b26a"), 5];
LOOK[COFFEE] = [hex("#7a5237"), hex("#7a5237"), 30];
LOOK[SIEVE] = [hex("#a7acb5"), hex("#a7acb5"), 6];
LOOK[PLATE] = [hex("#a35a4a"), hex("#a35a4a"), 4];
// On light paper the pale things are drawn darker, and in a dark room charcoal is drawn lighter, or nobody would see them.
const PALE = [...LOOK], DARK = [...LOOK];
PALE[WATER] = [hex("#74b4d4"), hex("#2f7fc4"), 9];
PALE[GLASS] = [hex("#518d84"), hex("#8fc0b5"), 5];
PALE[SHARDS] = [hex("#7db3aa"), hex("#8fc0b5"), 40];
PALE[NITROGEN] = [hex("#8d9df0"), hex("#8d9df0"), 8];
PALE[DRYICE] = [hex("#a3a8b4"), hex("#a3a8b4"), 14];
DARK[COAL] = [hex("#5e4c44"), hex("#5e4c44"), 18];
export const colours = (light) => (light ? PALE : DARK);
export const swatch = (kind, melted = false) => `rgb(${LOOK[kind][melted ? 1 : 0].join(" ")})`;

// Water with coffee in it: from clear to black, by how much of the light gets through. A cup at 1.3 % is brown, and a moka pot's 3 % is nearly black.
const BREW = hex("#3a1d0e"), dark = (share) => 1 - Math.exp(-share / 0.009);

// Planck's colour at each temperature. The brightness is squeezed: a real one grows a millionfold from 800 K to 2000 K.
const glow = Array.from({ length: 351 }, (_, n) => {
  const T = 500 + n * 10, [r, g, b] = blackbodyRGB(T), s = T < 780 ? 0 : Math.min(1, ((T - 780) / 720) ** 1.3);
  return [r * s, g * s, b * s, s];
});

// Heat: from liquid nitrogen to white-hot iron, with even steps of colour for even factors of temperature, and one hinge at 0 °C.
const HEAT = [[60, "#2a1a6e"], [150, "#3a52c9"], [230, "#4aa3e8"], [273.15, "#d9f1fb"], [300, "#5fb68a"], [373.15, "#f3d35c"], [600, "#f08a3c"], [1000, "#d9403a"], [1600, "#f7a8c4"], [2600, "#ffffff"]].map(([T, c]) => [T, hex(c)]);
export function heatColour(T) {
  let n = HEAT.findIndex(([at]) => at >= T);
  if (n <= 0) return HEAT.at(n)[1];
  const [a, p] = HEAT[n - 1], [b, q] = HEAT[n], f = (T - a) / (b - a);
  return p.map((v, c) => v + f * (q[c] - v));
}
const heatTable = Array.from({ length: 1301 }, (_, n) => heatColour(n * 2));
const LOW = hex("#3a6fd8"), HIGH = hex("#e8643c");
// Fuel gases can't be seen in life. A tint shows where they are.
const FUELS = [[H2, hex("#5c8fe0"), 0.6], [SPIRIT, hex("#9a78c8"), 0.5], [WOODGAS, hex("#9b8f80"), 0.6]];

/** Walls and lids belong to the look of the picture. The colours of real materials stay as they are. */
export function dressing(theme) {
  const [ground, edge, lip] = [theme.ground, theme.edge, theme.lip ?? theme.edge].map(hex), between = (p, q, f) => p.map((v, n) => v + (q[n] - v) * f);
  return { wall: between(ground, edge, 0.62), lid: between(ground, lip, 0.85) };
}
// Heat and pressure are read off by colour, so they stand on the same ground in every look.
const GROUND = [13, 12, 17], GROUND_LIGHT = [243, 242, 246];

/**
 * What to show is "matter", "heat", "pressure" or "oxygen". `px` is a Uint8ClampedArray of 4 × w × h. Where there is nothing but clear air
 * it stays transparent, so that what is behind shows. Returns whether anything glows, for a halo.
 */
export function paint(box, px, look = "matter", dress = null, light = false) {
  const { w, h, W, T, mat, m, X, wet, fog, P, V, depth, grain, flame, out, g, brew, pore } = box;
  const base = light ? GROUND_LIGHT : GROUND, clear = look === "matter", LOOK = colours(light);
  let at = 0, hot = false, r = 0, G = 0, b = 0, a = 0;
  const lay = (R, g2, B, s) => { r += (R - r) * s; G += (g2 - G) * s; b += (B - b) * s; a += (1 - a) * s; }; // colours count by a: they are taken out again below
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
    const i = x + 1 + (y + 1) * W, kind = mat[i], t = T[i];
    if (clear) r = G = b = a = 0; else { [r, G, b] = base; a = 1; }
    if (kind === WALL || kind === LID) {
      const c = dress ? (kind === LID ? dress.lid : dress.wall) : LOOK[kind][0], speck = (grain[i] / 256 - 0.5) * LOOK[kind][2];
      px[at] = c[0] + speck; px[at + 1] = c[1] + speck; px[at + 2] = c[2] + speck; px[at + 3] = 255;
      continue;
    }
    if (look === "heat") {
      const c = heatTable[Math.min(1300, Math.max(0, (t / 2) | 0))];
      lay(c[0], c[1], c[2], kind ? 1 : light ? 0.42 : 0.5);
    } else {
      const pores = look === "pressure" && matter[kind]?.porous; // there it is what drives the water
      if ((!kind || pores) && look === "pressure") {
        // Blue for less than the air outside, orange for more, full at a factor of three.
        const p = pores && pore[i] > 0 ? pore[i] : P[i], f = p > 0 ? Math.max(-1, Math.min(1, Math.log(p / ATM) / 1.1)) : -1, c = f < 0 ? LOW : HIGH;
        lay(c[0], c[1], c[2], Math.abs(f) ** 0.7);
      } else if (!kind && look === "oxygen") lay(64, 170, 150, 0.85 * Math.min(1, g[O2][i] * gases[O2].r * t / (box.Vg[i] * P[i] || 1) / 0.21)); // full where a fifth of the molecules are oxygen, as in air
      else if (!kind) for (const [gas, tint, much] of FUELS) if (box.present[gas] && g[gas][i] > 0) lay(tint[0], tint[1], tint[2], Math.min(much, 1.2 * g[gas][i] * gases[gas].r * t / (box.Vg[i] * P[i] || 1))); // by its share of the molecules
      if (kind && !pores) {
        const L = LOOK[kind], f = kind === WATER || kind === LEAD || kind === IRON || kind === COPPER || kind === STONE || kind === SAND ? X[i] : wet[i], s = L[0], l = L[1];
        const speck = (grain[i] / 256 - 0.5) * L[2];
        let R = s[0] + (l[0] - s[0]) * f + speck, g2 = s[1] + (l[1] - s[1]) * f + speck, B = s[2] + (l[2] - s[2]) * f + speck, full = 1;
        if (matter[kind].porous) { // wet grounds are darker, and a sieve has holes that show what is in them
          const s = Math.min(1, fog[i] / capacity(box, i)), thick = fog[i] > 0 ? dark(brew[i] / fog[i]) : 0;
          if (kind === COFFEE) { R *= 1 - 0.45 * s; g2 *= 1 - 0.5 * s; B *= 1 - 0.5 * s; }
          else if ((x + y) & 1) { R += (47 + (BREW[0] - 47) * thick - R) * s; g2 += (127 + (BREW[1] - 127) * thick - g2) * s; B += (196 + (BREW[2] - 196) * thick - B) * s; full = 0.25 + 0.75 * s; }
        } else if (brew[i] > 0 && m[i] > 0) { const s = dark(brew[i] / m[i]); R += (BREW[0] - R) * s; g2 += (BREW[1] - g2) * s; B += (BREW[2] - B) * s; }
        if (wet[i]) {
          full = Math.min(1, m[i] / (matter[kind].liquid.rho * V) * 1.6 + 0.15);
          if (!mat[i - W] && !out[i - W]) { R += 38; g2 += 38; B += 34; } // a bright edge where it meets the gas
        }
        if (kind === GLASS && !wet[i]) full = 0.62;
        lay(R, g2, B, full);
      }
      if (fog[i] > 0 && !matter[kind]?.porous) { // mist of 10 µm drops: an optical depth of 3 × mass / (2 ρ r) per area
        const c = light ? 176 : 226;
        lay(c, c + 3, c + 8, 1 - Math.exp(-15 * fog[i] / V * (depth / 0.1)));
      }
      if (kind && t > 780) {
        const c = glow[Math.min(350, ((t - 500) / 10) | 0)], s = 1 - c[3];
        r = r * s + c[0]; G = G * s + c[1]; b = b * s + c[2]; hot = true;
      } else if (flame[i] > 0.02) { const s = Math.min(1, flame[i]); lay(255, 150 + 90 * s, 60 + 120 * s, s); hot = true; }
    }
    const k = a > 0 ? 1 / a : 0;
    px[at] = r * k; px[at + 1] = G * k; px[at + 2] = b * k; px[at + 3] = 255 * a;
  }
  return hot;
}

/**
 * How far above white something at T belongs, from 0 to 1: even steps for even factors of the light that a black body gives at 560 nm, from none at 1000 K to all at 2000 K.
 * Lava at 1200 °C gives some 4,000 times the light of a body at 1000 K, and no screen has room for that, so only the order is real.
 */
export const above = (T) => Math.min(1, Math.max(0, (1 / 1000 - 1 / T) * 2000));
/** The sizes of a picture and of its halves, each half as large as the one before, with the odd one kept. Each of them covers the whole box, so that the halo lies round what glows. */
export const halves = (w, h) => Array.from({ length: 4 }, () => [w = Math.max(1, (w + 1) >> 1), h = Math.max(1, (h + 1) >> 1)]);
/** Only what glows, for a second picture that is laid over the first, spread out. The fourth number is how far above white it belongs, for a screen that can. With `solid` it is full, as a canvas needs it. */
export function halo(box, px, solid = true) {
  const { w, h, W, T, mat, flame } = box;
  let at = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
    const i = x + 1 + (y + 1) * W, t = T[i], f = Math.min(1, flame[i]);
    let r = 255 * f, g = 150 * f, b = 60 * f, s = 0.7 * f;
    if (mat[i] && t > 780) { const c = glow[Math.min(350, ((t - 500) / 10) | 0)]; r += c[0]; g += c[1]; b += c[2]; if (t > 1000) s = Math.max(s, above(t)); }
    px[at] = r; px[at + 1] = g; px[at + 2] = b; px[at + 3] = solid ? 255 : 255 * s;
  }
}
