import assert from "node:assert/strict";
import { test } from "node:test";
import { isoRing, isoPlane } from "../labs/iso.js";
import { ramjet } from "../js/ramjet.js";
import { staged } from "../js/staged.js";
import { brayton } from "../js/brayton.js";
import { ramjetStage } from "../labs/ramjet.js";
import { rocketStage } from "../labs/rocket.js";
import { burner } from "../labs/combustion.js";

const labels = svg => [...svg.matchAll(/<(?:desc|text|title)\b[^>]*>([^<]*)</g)].map(m => m[1]);
const targets = svg => [...svg.matchAll(/class="plant-unit( active)?" data-leg="(\d)"/g)].map(m => m[0]);

function checkViews(draw, path, t) {
  const frame = { path, t, gas: path.at(t), leg: Math.min(3, Math.floor(t)) };
  const flat = draw(frame), cut = draw({ ...frame, depth: true });
  assert.equal(draw({ ...frame, depth: false }), flat);
  assert.doesNotMatch(flat, /linearGradient/);
  assert.doesNotMatch(cut, /NaN|Infinity|undefined|null/);
  assert.deepEqual(labels(cut), labels(flat));
  assert.deepEqual(targets(cut), targets(flat));
  assert.match(cut, /A[\d.]+ [\d.]+ (0|60) 0 1/);
  assert.doesNotMatch(cut, /Gradient|<filter|url\(/);
  assert.notEqual(cut, flat);
  return cut;
}

test("ramjet cutaway keeps all four hit areas and the selected flame and nozzle", () => {
  for (const mach of [1, 2, 4]) for (const heat of [0, 1200]) {
    const path = ramjet({ mach, heat, recovery: 80 });
    for (const t of [0, .7, 1.5, 2.1, 3.6, 4]) {
      const svg = checkViews(ramjetStage,path,t);
      assert.equal(targets(svg).length, 4);
      assert.equal(svg.includes('class="plant-flame"'), heat > 0);
      assert.ok(svg.includes(isoRing("xz",0,0,0,26)));
      assert.equal(svg.includes('data-nozzle="divergent"'), path.states[4].mach > 1);
    }
  }
});

test("staged cutaway routes flow through the selected pumps, turbines and preburners", () => {
  for (const variant of ["full","fuel","oxidiser"]) for (const crossfeed of [5,30]) {
    const path = staged({ variant, crossfeed });
    for (const t of [0, .5, 1.5, 2.2, 3.8, 4]) {
      const svg = checkViews(rocketStage,path,t);
      assert.equal(targets(svg).length, 4);
      assert.ok(svg.includes(isoPlane("xy",0,0,-24)));
      assert.ok(svg.includes(isoRing("xy",0,0,-221,28)));
      assert.equal(svg.match(/class="pump plant-rotor"/g).length, 2);
      for (const part of ["preburner","turbine","crossfeed"]) {
        assert.equal(svg.split('class="' + part + '"').length - 1, variant === "full" ? 2 : 1);
      }
      assert.equal(svg.includes('class="bypass"'), variant !== "full");
    }
  }
});

test("burner cutaway keeps the selected fuel, live readings and air and exhaust streams", () => {
  for (const fuel of ["hydrogen","methane"]) for (const excess of [2.5,4.5]) {
    const path = brayton({ fuel, excess });
    const svg = checkViews(burner,path,2);
    assert.ok(svg.includes(isoRing("xz",0,0,0,30)));
    assert.ok(svg.includes(path.burn.symbol));
    assert.equal(svg.match(/class="stream"/g).length, 2);
  }
});
