import test from "node:test";
import assert from "node:assert/strict";
import { compareRing, scalingScan } from "../js/experiments.js";
import { isingCritical } from "../js/ising.js";

test("both ring updates track the same exact solution from both starts", () => {
  const {exact,runs} = compareRing({size:8,temp:2,field:-.25,samples:8192,seed:42});
  assert.deepEqual(runs.map(r=>r.sampler), ["metropolis","bath"]);
  for (const run of runs) for(const key of ["energy","m"]) {
    assert.ok(run[key].rhat < 1.02);
    assert.deepEqual(run[key].chains.map(c=>c.start),["up","down"]);
    for (const c of run[key].chains) {
      assert.equal(c.error, c.mean-exact[key]);
      assert.ok(c.ess > 100 && c.ess <= c.n);
      assert.ok(Math.abs(c.error) < 5*c.mcse);
    }
  }
});

test("two frozen runs stay visibly distinct even with zero exact mean", () => {
  const {runs}=compareRing({size:10,temp:.01,samples:16,seed:0xffffffff});
  for (const {m} of runs) {
    assert.equal(m.rhat,null);
    assert.deepEqual(m.chains.map(c=>c.mean),[1,-1]);
    assert.ok(m.chains.every(c=>c.mcse===null && c.warning==="constant"));
  }
  assert.throws(()=>compareRing({size:8,temp:2,samples:3}),RangeError);
});

test("finite-size rescaling uses signed susceptibility and absolute magnetisation", () => {
  const spec = {sizes:[8,12],temperatures:[isingCritical,2.6],samples:128};
  const points = scalingScan(spec);
  assert.equal(points.length,4);
  for (const p of points) {
    if (p.temp === isingCritical) assert.equal(p.scaledTemperature,0);
    else assert.ok(p.scaledTemperature>0);
    assert.ok(Math.abs(p.scaledMagnetisation**8 - p.absM**8*p.size)<1e-10);
    assert.ok(Math.abs(p.scaledSusceptibility**4*p.size**7 - p.symmetrySusceptibility**4)<1e-7);
    assert.ok(Math.abs(p.symmetrySusceptibility - p.susceptibility - p.size**2*p.m**2/p.temp)<1e-10);
    for(const k of ["energy","m","absM"])
      assert.ok(Math.abs(p.diagnostics[k].mean - p[k]) < 1e-12);
  }
  assert.throws(()=>scalingScan({...spec,field:1}),RangeError);
});

test("zero-field susceptibility uses both symmetry sectors on a cold square", () => {
  for (const sampler of ["metropolis","bath"]) {
    const [p]=scalingScan({sizes:[8],temperatures:[.01],start:"up",samples:100,sampler});
    assert.equal(p.susceptibility,0);
    assert.equal(p.symmetrySusceptibility,6400);
    assert.equal(p.diagnostics.response.mcse,null);
    assert.equal(p.diagnostics.m.method,sampler==="bath"?"batch":"geyer");
  }
});
