import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { gas, first, engine } from "../labs/models.js";
import { chamber, heightFor, isoHeight } from "../labs/chamber.js";

for (const dim of ["2", "3"]) {
  test(`${dim}D piston and scale move together in both views`, () => {
    for (const depth of [false, true]) {
      const project = depth ? isoHeight : y => y;
      const travel = project(heightFor(0,36)) - project(heightFor(1,36));
      const run = new Run(gas, { dim });
      for (const volume of [8, 17.5, 36]) {
        run.set({ volume });
        run.seek(1);
        const svg = chamber({ ...run.frame, depth, front:!depth }, true);
        const y = Number(svg.match(/id="piston" transform="translate\(0 ([\d.]+)\)"/)[1]);
        const tick = Number(svg.match(/d="M[\d.]+ ([\d.]+)H386"/)[1]);
        assert.ok(Math.abs(y - project(265) + volume*travel) < 1e-9);
        // The plane's right edge is 72 world units from its centre,
        // projected at 30 degrees. A circular rim is read at its tangent.
        assert.equal(tick - y, depth && dim === "2" ? 36 : 0);
        assert.equal(svg.includes("<ellipse"), depth && dim === "3");
        assert.match(svg, /class="handle"[\s\S]*pointer-events="all"/);
      }
    }
  });

  test(`${dim}D views retain heat, units and locked pistons on every leg`, () => {
    for (const demo of [gas, first, engine]) {
      const run = new Run(demo, demo === gas ? { dim, kind:"isochoric" } : { dim });
      for (let t = .5; t < run.end; t++) {
        run.seek(t);
        const { frame } = run;
        const legacy = chamber(frame, false);
        assert.equal(legacy.includes("<ellipse"), dim === "3");
        for (const depth of [false, true]) {
          const svg = chamber({ ...frame, depth, front:!depth }, false);
          assert.doesNotMatch(svg, /NaN|Infinity|undefined|pointer-events="all"/);
          assert.equal(svg.includes('class="handle locked"'), frame.kind === "isochoric");
          assert.equal(svg.match(/<desc.*<\/desc>/)[0], legacy.match(/<desc.*<\/desc>/)[0]);
          assert.ok(svg.includes(frame.gas.V.toFixed(1) + (dim === "2" ? " m²" : " L")));
        }
      }
    }
  });
}
