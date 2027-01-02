import { test } from "node:test";
import assert from "node:assert/strict";
import { statistics } from "../labs/statistics.js";
import { Run } from "../labs/kit/run.js";
import { equations } from "../labs/stat-tex.js";
import { references } from "../oracle/compare.mjs";
import { coexistence } from "../js/phases.js";

for (const demo of statistics) {
  test(demo.name+" reproducible observations, bounded controls and every plot", () => {
    const run = new Run(demo, {}, {seed:43});
    assert.equal(demo.plotLabels.length,demo.plots.length);
    assert.ok(equations[demo.name].includes("<path"));
    assert.ok(equations[demo.name].includes(demo.formula));
    const frame = () => ({...run.frame,params:run.params,plot:demo.plots[0]});
    run.seek(run.end/3);
    const single = demo.pictures.stage(frame());
    run.seek(0);
    for (let i=0;i<5;i++) run.advance(run.end/15);
    assert.equal(demo.pictures.stage(frame()),single);
    for (const [k,spec] of Object.entries(demo.params)) {
      for (const v of spec.options?.map(([v])=>v) ?? [spec.min,spec.max]) {
        run.set({[k]:v});
        // Another setting can leave only a part of the range.
        const [lo,hi] = spec.limits?.(run.params) ?? [v,v];
        assert.equal(run.params[k],spec.options ? v : Math.min(hi,Math.max(lo,v)));
        for (const t of [0,run.end]) {
          run.seek(t);
          for (const plot of demo.plots) {
            const f = {...frame(),plot};
            const info = demo.info(f,plot);
            assert.ok(info.variables.length>=3 && info.rows.length>=3 && info.description);
            const svg = demo.pictures.stage(f)+demo.pictures.chart(f,plot);
            assert.doesNotMatch(svg+JSON.stringify(info),/NaN|Infinity|undefined|\[object |<image|<script/i);
          }
        }
      }
      // The largest number of particles takes long, and once is enough.
      if (spec.log) run.set({[k]:spec.value});
    }
    run.close();
  });
}

test("Maxwell construction agrees with independent coexistence roots and pressure integrals", () => {
  for (const row of references().filter(r=>r.id===23 && r.inputs[0]<=1)) {
    const [t,a,b] = row.inputs, [pl,pg,area] = row.expected;
    const {liquid,vapour,p} = coexistence(t);
    for (const e of [liquid-a,vapour-b,p-pl,p-pg,p*(vapour-liquid)-area]) assert.ok(Math.abs(e)<1e-11);
  }
});
