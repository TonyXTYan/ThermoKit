import { blackbodyRGB } from "../js/blackbody.js";

// A fixed false-colour scale keeps the same temperature comparable between
// experiments. Log spacing leaves room for the most common range (100–1500 K)
// as well as hotter states reached during compression or expansion.
const stops = [
  // kelvin, dark background, light background
  [25,   [153, 130, 255], [91, 60, 177]],
  [100,  [85,  143, 255], [35, 84, 190]],
  [200,  [72,  193, 255], [0, 108, 171]],
  [300,  [85,  219, 203], [0, 117, 111]],
  [500,  [255, 211, 105], [159, 101, 0]],
  [900,  [255, 141, 68],  [187, 73, 14]],
  [1500, [255, 98,  76],  [185, 44, 34]],
  [3000, [255, 88,  120], [169, 25, 69]],
  [10000, [255, 170, 225], [133, 24, 107]],
];

export function thermalRGB(T, light = false) {
  const i = stops.findIndex(([k]) => k >= T);
  const palette = light ? 2 : 1;
  if (i <= 0) return stops.at(i)[palette];
  const a = stops[i - 1], b = stops[i];
  const f = Math.log(T / a[0]) / Math.log(b[0] / a[0]);
  return a[palette].map((v, j) => Math.round(v + f * (b[palette][j] - v)));
}

export function particleRGB(T, colour, light) {
  return colour === "blackbody" ? blackbodyRGB(T) : thermalRGB(T, light);
}

// At fixed path position, change the bath at the nearer Carnot corner.
// Elsewhere the fixed-volume gas has its own final temperature control.
export function temperatureKey({ params, frame, t }) {
  if ("hot" in params) return frame.path.states[Math.round(t)].T === params.hot ? "hot" : "cold";
  return params.kind === "isochoric" ? "finalT" : "startT";
}

// The control is linear in the setting (5 K per step). Its track shows
// the resulting gas temperature, which can be nonlinear on an adiabat.
export function temperatureScale(run, light) {
  const { demo, params, t } = run;
  const key = temperatureKey(run);
  const { min, max, step } = demo.params[key];
  const samples = Array.from({ length: 25 }, (_, i) => {
    const preview = demo.simulate({ ...params, [key]: min + (max - min) * i / 24 });
    preview.seek(t);
    return preview.frame().gas.T;
  });
  const points = samples.map(T => `rgb(${particleRGB(T, params.colour, light)})`);
  return { key, min, max, step, low: samples[0], high: samples.at(-1),
    gradient: `linear-gradient(to right, ${points.join(", ")})` };
}
