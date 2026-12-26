import { test } from "node:test";
import assert from "node:assert/strict";
import { histogram, speedLaw, speedChart, correctionChart } from "../labs/distributions.js";
import { speeds } from "../labs/particles.js";
import { state } from "../js/thermo.js";

for (const dim of [2, 3]) {
  test(`${dim}D speed curve integrates to one with the marked mean, RMS and peak`, () => {
    const { density, mode, mean, rms, sigma } = speedLaw({ dim, T: 300 });
    assert.equal(density(-sigma), 0);
    const moments = [0, 0, 0];
    const dv = sigma / 2000;
    for (let i = 0; i < 20000; i++) {
      const v = dv * (i + 0.5);
      for (let j = 0; j < moments.length; j++) moments[j] += density(v) * v ** j * dv;
    }
    assert.ok(Math.abs(moments[0] - 1) < 2e-8);
    assert.ok(Math.abs(moments[1] / mean - 1) < 1e-8);
    assert.ok(Math.abs(Math.sqrt(moments[2]) / rms - 1) < 1e-8);
    assert.ok(density(mode - dv) < density(mode) && density(mode + dv) < density(mode));
  });

  test(`${dim}D histograms use all chamber particles and a common scale at 300 and 1200 K`, () => {
    const maxima = [];
    for (const T of [40, 100, 300, 1200, 1500, 7800]) {
      const gas = state(2, T, 36, dim, "virial");
      const sample = speeds(gas);
      const bins = histogram(sample, speedLaw(gas).sigma);
      if (T === 300 || T === 1200) maxima.push(bins.max);
      assert.ok(bins.max >= Math.max(...sample));
      assert.equal(bins.counts.reduce((a, b) => a + b), sample.length);
      assert.ok(Math.abs(bins.density.reduce((a, b) => a + b) * bins.width - 1) < 1e-12);
      assert.doesNotMatch(speedChart(gas) + correctionChart(gas), /NaN|Infinity|undefined/);
    }
    assert.equal(maxima[0], maxima[1]);
  });
}
