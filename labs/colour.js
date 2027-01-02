import { temperatureAt, temperatureChange, temperatureRange, travel } from "./temperature.js";
import { blackbodyRGB } from "../js/blackbody.js";

// A fixed false-colour scale keeps the same temperature comparable between
// experiments. Log spacing leaves room for the most common range (100–1500 K)
// as well as hotter states reached during compression or expansion.
const stops = [
  // kelvin, dark background, light background
  [3,    [166, 100, 250], [93, 30, 148]],
  [25,   [153, 130, 255], [91, 60, 177]],
  [100,  [85,  143, 255], [35, 84, 190]],
  [200,  [72,  193, 255], [0, 108, 171]],
  [300,  [85,  219, 203], [0, 117, 111]],
  [500,  [255, 211, 105], [159, 101, 0]],
  [900,  [255, 141, 68],  [187, 73, 14]],
  [1500, [255, 98,  76],  [185, 44, 34]],
  [3000, [255, 88,  120], [169, 25, 69]],
  [10000, [255, 149, 201], [143, 20, 95]],
  [40000, [255, 189, 225], [125, 23, 99]],
  [300000, [255, 220, 240], [99, 12, 74]],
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

// Sample the actual path for the gradient, including the nonlinear adiabats.
export function temperatureScale(run, light) {
  const { demo, params, t } = run;
  const key = temperatureKey(run);
  const range = temperatureRange(run, key);
  const samples = Array.from({ length: 49 }, (_, i) => {
    const value = temperatureAt(travel * i / 48, range);
    const preview = demo.simulate({ ...params, ...temperatureChange(params, key, value) });
    preview.seek(t);
    return preview.frame().gas.T;
  });
  const points = samples.map(T => `rgb(${particleRGB(T, params.colour, light)})`);
  return { key, ...range, low: samples[0], high: samples.at(-1),
    gradient: `linear-gradient(to right, ${points.join(", ")})` };
}

// The gas temperature at both ends of that control, at any time on the path.
export function temperatureEnds(run) {
  const key = temperatureKey(run), { min, max } = temperatureRange(run, key);
  const ends = [min, max].map(value => run.demo.simulate({ ...run.params, ...temperatureChange(run.params, key, value) }));
  return t => ends.map(end => { end.seek(t); return end.frame().gas.T; });
}

// Find the nearest available setting for a reference colour. The gas temperature
// increases with the linked control even between reservoir contacts.
export function referenceSetting(run, target) {
  const key = temperatureKey(run);
  const { min, max, step } = temperatureRange(run, key);
  function at(i) {
    const settings = temperatureChange(run.params, key, min + i * step);
    const preview = run.demo.simulate({ ...run.params, ...settings });
    preview.seek(run.t);
    return { settings, T: preview.frame().gas.T };
  }
  let lo = 0, hi = (max - min) / step;
  while (hi - lo > 1) {
    const i = Math.floor((lo + hi) / 2);
    if (at(i).T < target) lo = i;
    else hi = i;
  }
  const a = at(lo), b = at(hi);
  return (Math.abs(a.T - target) <= Math.abs(b.T - target) ? a : b).settings;
}
