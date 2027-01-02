import { test } from "node:test";
import assert from "node:assert/strict";
import { gammaStirling, linkage } from "../js/gamma.js";
import { gammaSpace, gammaStage, layout } from "../labs/gamma.js";
import { cameraState } from "../labs/space.js";

const views = [undefined, cameraState(0,0,false), cameraState(0,0,true), cameraState(70,10,true)];
const near = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<tol, a+" versus "+b);
const numbers = d => d.slice(1).split("L").map(p => p.split(" ").map(Number));

test("two rods drive a single gamma flywheel from its hub throughout a revolution", () => {
  for (const lead of [60,90,120]) {
    const path = gammaStirling({lead});
    for (let i=0; i<=36; ++i) for (const camera of views) {
      const t = i/9, gas = path.at(t), {model,c} = gammaSpace({path,gas,camera});
      assert.equal(model.match(/class="flywheel"/g).length,1);
      assert.equal(model.match(/class="crank-link"/g).length,2);
      assert.equal(model.match(/class="common-shaft"/g).length,1);
      assert.doesNotMatch(model,/NaN|undefined|Infinity/);
      // Each rod is the first line of its link. Its ends are the wrist and the pin.
      const both = layout(gas,lead);
      for (const name of ["power","displacer"]) {
        const spec = both[name];
        near(Math.hypot(...spec.pin),linkage.radius);
        near(Math.hypot(spec.pin[0]-spec.wrist[0],spec.pin[1]-spec.wrist[1]),name==="power" ? linkage.powerRod : linkage.displacerRod);
        const ends = [spec.wrist,spec.pin].map(([x,z]) => c.pt([x,spec.y,z]));
        const found = model.split('class="crank-link"').slice(1).some(part => {
          const line = numbers(part.match(/ d="([^"]+)"/)[1]);
          return line.length===2 && line.every((p,j) => Math.hypot(p[0]-ends[j][0],p[1]-ends[j][1])<.02);
        });
        assert.ok(found,name+" rod at "+t);
      }
    }
  }
});

test("one straight pipe joins the cold end to the head of the power cylinder", () => {
  const path = gammaStirling(), {pipe,tube,cylinder} = layout(path.at(0),90);
  // It is upright, and starts in the cold clearance that the displacer never enters.
  near(pipe.low[0],pipe.high[0]);
  assert.ok(pipe.low[0]>tube.right-linkage.coldGap && pipe.low[0]<tube.right);
  // Its upper end is on the wall of the barrel, beyond the piston at the top of its stroke.
  const [u,v] = cylinder.axis, [x,z] = pipe.high;
  const distance = x*u+z*v, side = Math.abs(x*v-z*u);
  assert.ok(Math.abs(side-linkage.powerBore)<1.5, "side "+side);
  assert.ok(distance>cylinder.crown && distance<cylinder.head, "distance "+distance);
  for (const camera of views) {
    const {model} = gammaSpace({path,gas:path.at(1),camera});
    assert.equal(model.match(/class="transfer-duct"/g).length,1);
  }
});

test("the arrow in the pipe follows the piston, and the mass in the power cylinder follows the gas", () => {
  const path = gammaStirling();
  for (let i=0; i<80; ++i) {
    const g = path.at(i/20), v = (path.vMax-path.vMin)*(g.power+linkage.powerGap/(2*linkage.radius));
    near(g.powerMass,v*g.P/(.287*path.cold),1e-12);
    const step = path.at(Math.min(4,i/20+.001)).power-g.power;
    if (Math.abs(step)>1e-5) assert.equal(g.powerFlow>0,step>0);
  }
  // Flat has no camera, and a slide may ask for depth alone.
  for (const depth of [false,true]) assert.match(gammaStage({path,gas:path.at(1),depth}),/Air pipe/);
});
