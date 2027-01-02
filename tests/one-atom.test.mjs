import assert from "node:assert/strict";
import { test } from "node:test";
import { heatFlow } from "../js/heat-flow.js";
import { boltzmann } from "../js/chances.js";
import { randomFrom } from "../labs/kit/run.js";

// A few atoms on each side, all at 400 K. Each followed atom keeps what it did over some 40 s, so ask it now and then.
for (const dims of [2,3]) test(`${dims}D: one atom that is followed for long reads the temperature`, () => {
  const sim = heatFlow({ ta:400, tb:400, na:.5, nb:.5, ma:"helium", mb:"argon", dim:String(dims), how:"atoms", joined:"on", link:"copper", probe:"off", show:"shown" },{ random:randomFrom(42) });
  const n = 16, sums = [0,0,0], high = [0,0,0];
  let mean = 0;
  for (let k=0;k<n;k++) {
    sim.advance(40);
    const f = sim.frame();
    mean += (f.a.T+f.b.T)/2/n;
    f.lone.ones.forEach(({ sum, all, seen },i) => {
      assert.ok(Math.abs(seen.reduce((a,b) => a+b,0)-all)<.02*all);
      sums[i] += sum/all/boltzmann/n;
      high[i] += seen.slice(5).reduce((a,b) => a+b,0)/all/n; // more than 10 zJ
    });
  }
  for (const [i,T] of sums.entries()) {
    assert.ok(Math.abs(T-400)<80,`atom ${i} says ${T} K, all of them ${mean} K`);
    assert.ok(Math.abs(high[i]-Math.exp(-10/(boltzmann*400)))<.07,`atom ${i} is above 10 zJ for ${high[i]} of the time`);
  }
});
