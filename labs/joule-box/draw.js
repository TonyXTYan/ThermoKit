// Draws a Joule Box into pixels, one for each square. It takes any canvas, so a slide can use it as well as the lab.
import { blackbodyRGB } from "../../js/blackbody.js";
import { matter, WATER, SAND, STONE, COPPER, IRON, LEAD, GLASS, NITROGEN, DRYICE, ETHANOL, WOOD, COAL, PLATE, SHARDS, WALL, LID, O2, ATM, H2, SPIRIT, WOODGAS, gases } from "../../js/joule-data.js";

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
LOOK[WOOD] = [hex("#8a5a34"), hex("#8a5a34"), 16];
LOOK[COAL] = [hex("#2c2a2e"), hex("#2c2a2e"), 18];
LOOK[LID] = [hex("#c9b26a"), hex("#c9b26a"), 5];
LOOK[PLATE] = [hex("#a35a4a"), hex("#a35a4a"), 4];
export const swatch = (kind, melted = false) => `rgb(${LOOK[kind][melted ? 1 : 0].join(" ")})`;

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

/**
 * box.look: "matter", "heat", "pressure" or "oxygen". `px` is a Uint8ClampedArray of 4 × w × h, and `ground` the colour of still air.
 * Returns the squares that glow, for a halo.
 */
export function paint(box, px, look = "matter", ground = [13, 12, 17], light = false) {
  const { w, h, W, T, mat, m, X, wet, fog, P, V, depth, grain, flame, out, g } = box;
  let at = 0, hot = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
    const i = x + 1 + (y + 1) * W, kind = mat[i], t = T[i];
    let r = ground[0], G = ground[1], b = ground[2];
    if (look === "heat") {
      const c = heatTable[Math.min(1300, Math.max(0, (t / 2) | 0))], s = kind ? 1 : light ? 0.42 : 0.5;
      if (kind === LID) { r = 201; G = 178; b = 106; }
      else if (kind === WALL) { r = 75; G = 74; b = 87; }
      else { r += (c[0] - r) * s; G += (c[1] - G) * s; b += (c[2] - b) * s; }
    } else if (look === "pressure" && !kind) {
      // Blue for less than the air outside, orange for more, full at a factor of three.
      const f = P[i] > 0 ? Math.max(-1, Math.min(1, Math.log(P[i] / ATM) / 1.1)) : -1, c = f < 0 ? LOW : HIGH, s = Math.abs(f) ** 0.7;
      r += (c[0] - r) * s; G += (c[1] - G) * s; b += (c[2] - b) * s;
    } else if (look === "oxygen" && !kind) {
      const s = Math.min(1, g[O2][i] / (box.Vg[i] || V) / 0.28 * (t / 293));
      r += (64 - r) * s * 0.8; G += (170 - G) * s * 0.8; b += (150 - b) * s * 0.8;
    }
    if (!kind && look === "matter") for (const [gas, tint, much] of FUELS) if (box.present[gas] && g[gas][i] > 0) {
      const s = Math.min(much, 1.2 * g[gas][i] * gases[gas].r * t / (box.Vg[i] * P[i] || 1)); // by its share of the molecules
      r += (tint[0] - r) * s; G += (tint[1] - G) * s; b += (tint[2] - b) * s;
    }
    if (kind && look !== "heat") {
      const L = LOOK[kind], f = kind === WATER || kind === LEAD || kind === IRON || kind === COPPER || kind === STONE || kind === SAND ? X[i] : wet[i], s = L[0], l = L[1];
      const speck = (grain[i] / 256 - 0.5) * L[2];
      let R = s[0] + (l[0] - s[0]) * f + speck, g2 = s[1] + (l[1] - s[1]) * f + speck, B = s[2] + (l[2] - s[2]) * f + speck;
      let full = 1;
      if (wet[i]) {
        full = Math.min(1, m[i] / (matter[kind].liquid.rho * V) * 1.6 + 0.15);
        if (!mat[i - W] && !out[i - W]) { R += 38; g2 += 38; B += 34; } // a bright edge where it meets the gas
      }
      if (kind === GLASS && !wet[i]) full = 0.62;
      r += (R - r) * full; G += (g2 - G) * full; b += (B - b) * full;
    }
    if (look !== "heat") {
      if (fog[i] > 0) { // mist of 10 µm drops: an optical depth of 3 × mass / (2 ρ r) per area
        const s = 1 - Math.exp(-15 * fog[i] / V * (depth / 0.1)), c = light ? 176 : 226;
        r += (c - r) * s; G += (c + 3 - G) * s; b += (c + 8 - b) * s;
      }
      if (kind && t > 780) {
        const c = glow[Math.min(350, ((t - 500) / 10) | 0)], s = 1 - c[3];
        r = r * s + c[0]; G = G * s + c[1]; b = b * s + c[2]; hot = true;
      }
      else if (flame[i] > 0.05) { const s = Math.min(1, flame[i]); r += 255 * s; G += 170 * s; b += 80 * s; hot = true; }
    }
    px[at] = r; px[at + 1] = G; px[at + 2] = b; px[at + 3] = 255;
  }
  return hot;
}

/** Only what glows, for a second picture that is laid over the first, spread out. */
export function halo(box, px) {
  const { w, h, W, T, mat, flame } = box;
  let at = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, at += 4) {
    const i = x + 1 + (y + 1) * W, t = T[i];
    let c = null;
    if (mat[i] && t > 780) c = glow[Math.min(350, ((t - 500) / 10) | 0)];
    const f = Math.min(1, flame[i]);
    px[at] = (c ? c[0] : 0) + 255 * f; px[at + 1] = (c ? c[1] : 0) + 150 * f; px[at + 2] = (c ? c[2] : 0) + 60 * f; px[at + 3] = 255;
  }
}
