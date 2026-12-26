import assert from "node:assert/strict";
import { test } from "node:test";
import { peakMicrons, relativeRadiance } from "../js/blackbody.js";
import { spectrumChart } from "../labs/spectrum.js";

test("the normalised Planck curve agrees with radiance per metre in SI units", () => {
  const h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;
  const radiance = (T, lambda) => 2 * h * c ** 2 / (lambda ** 5 * Math.expm1(h * c / (lambda * k * T)));
  for (const T of [3, 10, 300, 1800, 5800, 40000, 300000]) {
    const peak = peakMicrons(T);
    assert.ok(Math.abs(relativeRadiance(T, peak) - 1) < 1e-14);
    assert.ok(relativeRadiance(T, peak * 0.999) < 1);
    assert.ok(relativeRadiance(T, peak * 1.001) < 1);
    const max = radiance(T, peak * 1e-6);
    for (const w of [0.02, 0.38, 0.78, 60, peak / 2, 2 * peak, 6 * peak]) {
      const expected = radiance(T, w * 1e-6) / max;
      assert.ok(Math.abs(relativeRadiance(T, w) - expected) < 1e-13);
    }
  }
  for (const invalid of [0, -1, Infinity, NaN]) {
    assert.throws(() => relativeRadiance(invalid, 1), RangeError);
    assert.throws(() => relativeRadiance(300, invalid), RangeError);
  }
});

test("a log axis preserves the visible band and follows the true Wien peak", () => {
  for (const T of [3, 10, 300, 2700, 5800, 40000, 300000]) {
    const svg = spectrumChart({ T });
    assert.doesNotMatch(svg, /Infinity|NaN|undefined/);
    const curve = svg.match(/class="planck" d="M([^"]+)"/)[1].split("L").map(pair => pair.split(" ").map(Number));
    const [blue, width] = svg.match(/class="visible-band" x="([\d.]+)" width="([\d.]+)"/).slice(1).map(Number);
    const left = curve[0][0], right = curve.at(-1)[0];
    assert.ok(left < blue && blue + width < right);
    // Infer the peak's x coordinate from the two known wavelengths alone.
    const peak = 2897.771955 / T;
    const expected = blue + width * Math.log(peak / 0.38) / Math.log(0.78 / 0.38);
    const [px, py] = svg.match(/class="wien-peak" cx="([\d.]+)" cy="([\d.]+)"/).slice(1).map(Number);
    assert.ok(Math.abs(px - expected) < 0.15);
    assert.ok(curve.some(([x, y]) => x === px && y === py));
    assert.ok(curve.every(([x, y], i) => y >= py && y <= 251 && (!i || x >= curve[i - 1][0])));
  }
});
