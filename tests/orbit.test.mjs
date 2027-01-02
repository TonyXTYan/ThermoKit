import { test } from "node:test";
import assert from "node:assert/strict";
import { axes, orbit } from "../labs/orbit.js";
import { stirlingBench } from "../labs/bench.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

test("the camera projects perpendicular screen axes at equal scale", () => {
  for (const yaw of [-42,-23,0,24,42]) for (const pitch of [27,37,50]) {
    const [[a,b],[c,d]] = axes(orbit(yaw,pitch));
    assert.ok(Math.abs(a*b+c*d)<1e-12);
    assert.ok(Math.abs(a*a+c*c-b*b-d*d-1)<1e-12);
    assert.ok(a>0 && d>0);
    // Look along the camera ray and a point projects to the origin.
    const rad = Math.PI/180;
    const point = stirlingBench(true,0,0,orbit(yaw,pitch)).point;
    const ray = point(Math.sin(yaw*rad),Math.cos(yaw*rad),Math.tan(pitch*rad));
    assert.ok(Math.hypot(...ray)<.001);
  }
  assert.deepEqual(orbit(-200,95),orbit(-42,50));
  assert.deepEqual(orbit(null,NaN),orbit());
});

test("orbit moves the camera around the bench without following a piston or moving the thermodynamic state", () => {
  const demo = labs.find(d=>d.name==="stirling");
  // The crank engines have one drawing for every view. See gamma-geometry and pancake.
  for (const drive of ["wheel","pistons"]) {
    const run = new Run(demo,{drive});
    const cameras = [orbit(-42,50), orbit(0,27), orbit(42,27), orbit(24,37)];
    const body = camera => demo.pictures.stage({...run.frame,depth:true,camera});
    const frame = svg => svg.match(/class="orbit-model" transform="([^"]+)"/)[1];
    const transforms = cameras.map(c=>frame(body(c)));
    assert.equal(new Set(transforms).size,cameras.length);
    for (let i=0; i<=24; i++) {
      run.seek(i/6);
      const state = {...run.frame.gas};
      for (const [j,camera] of cameras.entries()) {
        const svg = body(camera);
        assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
        assert.equal((svg.match(/class="flywheel"/g) ?? []).length,drive==="pistons" ? 0 : 1);
        assert.equal(frame(svg),transforms[j]);
        assert.deepEqual(run.frame.gas,state);
      }
    }
  }
});
