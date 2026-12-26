import assert from "node:assert/strict";
import { test } from "node:test";
import { iso, isoPath, isoPlane, isoRing } from "../labs/iso.js";
import { particleProjection, travelHeight } from "../labs/chamber.js";
import { position } from "../labs/particles.js";

const near = (a,b,tol = 1e-8) => assert.ok(Math.abs(a-b)<tol, a + " vs " + b);

test("all three projected axes share a unit scale and span 120 degrees", () => {
  const axes = [[1,0,0],[0,1,0],[0,0,1]].map(p => iso(...p));
  for (const [i, [u,v]] of axes.entries()) {
    near(Math.hypot(u,v),1);
    for (const [x,y] of axes.slice(i+1)) near(x*u+y*v,-.5);
  }
  assert.equal(isoPath([[0,0,0],[1,1,1],[0,0,1]],true), "M0 0L0 0L0 -1Z");
});

test("both axes of each projected disc and the rotating face lie on the same rim", () => {
  for (const plane of ["xy","xz","yz"]) {
    const r = 51;
    const [a,b,c,d] = isoPlane(plane).slice(7,-1).split(" ").map(Number);
    const [major,minor,deg] = isoRing(plane,0,0,0,r).split("A")[1].split(" ").map(Number);
    const angle = deg*Math.PI/180;
    for (let i = 0; i < 48; i++) {
      const phase = i*Math.PI/24;
      const x = r*Math.cos(phase), y = r*Math.sin(phase);
      const u = a*x+c*y, v = b*x+d*y;
      const p = (u*Math.cos(angle)+v*Math.sin(angle))/major;
      const q = (v*Math.cos(angle)-u*Math.sin(angle))/minor;
      near(p*p+q*q,1,.0004);
    }
  }
});

test("Carnot projects the same particle tracks on the disc or in the 2D plane", () => {
  for (const dim of [2,3]) for (const V of [1,18,36]) {
    const f = { gas:{ V,dim }, capacity:36 };
    for (let i = 0; i < 68; i++) {
      const p = position(i,dim,142,3);
      const {transform} = particleProjection(i,f,142,3,false,true);
      const [u,v] = transform.slice(10,-1).split(" ").map(Number);
      const height = 185*V/36;
      const inset = (height-travelHeight(f))/2;
      near(u, .7*Math.sqrt(3)/2*(p.x-p.z),.006);
      near(v, 225-.78*(inset+p.y*travelHeight(f))+.35*(p.x+p.z),.006);
      if (dim === 2) assert.equal(p.z,0);
    }
  }
});
