import { test } from "node:test";
import assert from "node:assert/strict";
import { gammaStirling, linkage } from "../js/gamma.js";
import { gammaStage } from "../labs/gamma.js";

const picture = (path,t,depth) => gammaStage({ path, gas:path.at(t), depth });
const near = (a,b,tol=.016) => assert.ok(Math.abs(a-b)<tol, a+" versus "+b);

test("two outboard cranks drive a single gamma flywheel throughout a revolution", () => {
  for (const lead of [60,90,120]) {
    const path = gammaStirling({lead});
    for (let i=0; i<=72; ++i) for (const depth of [true,false]) {
      const t=i/18, svg=picture(path,t,depth);
      assert.equal(svg.match(/class="flywheel"/g).length,1);
      assert.equal(svg.match(/class="crank-link"/g).length,2);
      assert.equal(svg.match(/class="common-shaft"/g).length,1);
      // The pin and wrist coordinates are in each rod's plane, before projection.
      const links = [...svg.matchAll(/<path d="M([-\d.]+) 0L([-\d.]+) ([-\d.]+)"[^>]+stroke-width="7"/g)];
      assert.equal(links.length,2);
      for (const [j,link] of links.entries()) {
        const [wrist,x,y] = link.slice(1).map(Number);
        const angle = (t*90+j*lead)*Math.PI/180;
        near(x,-linkage.radius*Math.cos(angle));
        near(y,-linkage.radius*Math.sin(angle));
        near(Math.hypot(x-wrist,y),j ? linkage.displacerRod : linkage.powerRod);
        if (!j) {
          // Power rod at the open end of the cylinder, including its half width.
          const slope = Math.abs(y/(x-wrist));
          assert.ok((-104-wrist)*slope+3.5*Math.hypot(1,slope)<linkage.powerBore);
          assert.ok(wrist+7 < -104);
        }
      }
    }
  }
});

test("flat cylinder sides meet the end caps at the physical radii", () => {
  const svg = picture(gammaStirling(),1,false);
  for (const [name,r] of [["power-cylinder",linkage.powerBore],["displacer-tube",linkage.displacerBore]]) {
    const sides = svg.split('class="'+name+'"')[1].match(/<path d="M[^ ]+ ([-\d.]+)h[\d.]+L[^ ]+ ([-\d.]+)h/);
    assert.deepEqual(sides.slice(1).map(Number),[-r,r]);
  }
});

test("flow along the cold passage follows the change of mass in the power cylinder", () => {
  const path = gammaStirling();
  // From the power cylinder to the displacer is the forward path in the SVG.
  // Positive dash offset moves dots back towards the filling power cylinder.
  const offset = t => +picture(path,t,true).match(/class="power-flow"[^>]+stroke-dashoffset="([^"]+)"/)[1];
  for (let i=0; i<=80; ++i) {
    const g = path.at(i/20);
    const v = (path.vMax-path.vMin)*(g.power+linkage.powerGap/(2*linkage.radius));
    near(g.powerMass,v*g.P/(.287*path.cold),1e-12);
    near(offset(i/20),150*g.powerMass);
  }
  assert.ok(offset(1)>offset(0));
  // As pressure drops the flow reverses before the piston stops.
  assert.ok(offset(2)<offset(1.6) && path.at(2).power>path.at(1.6).power);
  assert.equal(offset(4),offset(0));
});

test("the cold branch runs through open space from the power port to the regenerator tee", () => {
  const path = gammaStirling();
  for (const depth of [false,true]) {
    const svg = picture(path,1,depth);
    const pipe = svg.match(/d="M([^"]+)"[^>]*class="power-flow"/)[1]
      .split("L").map(p => p.split(" ").map(Number));
    assert.equal(pipe.length,4);
    assert.ok(svg.indexOf('class="transfer-duct"') > svg.indexOf('class="displacer-tube"'));
    // Compare the two exposed bends and the tee to the upper/lower
    // tangent lines of each cylinder in the actual projected drawing.
    for (const [name,sign] of [["power-cylinder",1],["displacer-tube",-1]]) {
      const shell = svg.split('class="'+name+'"')[1];
      const [a,b,,,x,y] = shell.match(/matrix\(([^)]+)\)/)[1].split(" ").map(Number);
      const radius = Math.abs(+shell.match(/<path d="M[^ ]+ ([-\d.]+)h/)[1]);
      for (const [u,v] of pipe.slice(1)) {
        const gap = sign*(v-y-b*(u-x)/a)-radius;
        assert.ok(gap >= 5, name+" gap "+gap);
      }
    }
    const tee = svg.split('class="transfer-duct"')[1].match(/<circle cx="([^"]+)" cy="([^"]+)"/);
    assert.deepEqual(tee.slice(1).map(Number),pipe[3]);
  }
});
