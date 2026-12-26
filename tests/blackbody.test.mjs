import assert from "node:assert/strict";
import { test } from "node:test";
import { blackbodyRGB, peakMicrons } from "../js/blackbody.js";

test("Wien peak follows the wavelength form of the displacement law", () => {
  // NIST CODATA https://physics.nist.gov/cgi-bin/cuu/Value?bwien in µm·K
  for (const T of [3, 10, 100, 300, 1500, 5800, 8000, 40000, 270000]) {
    assert.ok(Math.abs(T * peakMicrons(T) - 2897.771955) < 1e-6);
  }
  for (const T of [NaN, Infinity, 0, -1]) {
    assert.throws(() => peakMicrons(T), RangeError);
    assert.throws(() => blackbodyRGB(T), RangeError);
  }
});

test("visible hues stay normalised and the cold tail remains red", () => {
  for (let T = 10; T <= 40000; T += 10) {
    const rgb = blackbodyRGB(T);
    assert.equal(Math.max(...rgb), 255);
    assert.ok(rgb.every(c => Number.isInteger(c) && c >= 0));
    if (T <= 900) assert.deepEqual(rgb, [255, 0, 0]);
  }
  const [r, g, b] = blackbodyRGB(1500);
  assert.ok(r > g && g > b);
  assert.deepEqual(blackbodyRGB(3), [255, 0, 0]);
  assert.ok(Math.min(...blackbodyRGB(6500)) > 240);
  for (const T of [20000, 40000, 270000]) {
    const [red, green, blue] = blackbodyRGB(T);
    assert.ok(blue === 255 && blue > green && green > red && red > 140);
  }
});

test("in-gamut hues follow the independent Krystek approximation to the Planckian locus", () => {
  for (let T = 2000; T <= 8000; T += 25) {
    // Recover CIE 1960 u,v from displayed 8-bit sRGB via XYZ.
    const [r, g, b] = blackbodyRGB(T).map(c => c / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const X = .4124 * r + .3576 * g + .1805 * b;
    const Y = .2126 * r + .7152 * g + .0722 * b;
    const Z = .0193 * r + .1192 * g + .9505 * b;
    const d = X + 15 * Y + 3 * Z;
    // M. Krystek (1985), An algorithm to calculate correlated colour temperature.
    const u = (.860117757 + 1.54118254e-4 * T + 1.28641212e-7 * T ** 2)
      / (1 + 8.42420235e-4 * T + 7.08145163e-7 * T ** 2);
    const v = (.317398726 + 4.22806245e-5 * T + 4.20481691e-8 * T ** 2)
      / (1 - 2.89741816e-5 * T + 1.61456053e-7 * T ** 2);
    assert.ok(Math.hypot(4 * X / d - u, 6 * Y / d - v) < .002, T + " K");
  }
});
