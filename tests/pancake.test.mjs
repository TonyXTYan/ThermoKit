import test from "node:test";
import assert from "node:assert/strict";
import { pancakeStirling, pancake, pancakeLimits } from "../js/pancake.js";
import { pancakeSpace, pancakeStage, plateAt } from "../labs/pancake.js";
import { cameraState } from "../labs/space.js";

const close = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)), `${a} and ${b}`);

// Work out the engine again in SI units from its drawing, without the shared model.
function direct({warm,cool,lead}, n=20000) {
  const s = pancake, u = s.unit/1000, area = R => Math.PI*(R*u)**2, R = 287, m = pancakeStirling({warm,cool,lead}).charge/1000;
  const pinned = (a,L) => s.radius*Math.cos(a)+Math.sqrt(L**2-(s.radius*Math.sin(a))**2); // shaft to wrist
  const at = a => {
    const b = a+lead*Math.PI/180;
    const lift = s.displacerRod+s.radius-pinned(b,s.displacerRod), out = s.powerRod+s.radius-pinned(a,s.powerRod);
    const h = area(s.chamber)*(s.gap+lift)*u;
    const c = area(s.chamber)*(s.gap+2*s.radius-lift+s.thickness)*u-area(s.displacer)*s.thickness*u
      +area(s.bore)*(s.powerGap+out)*u+area(s.hole)*s.plate*u;
    return { h, V:h+c, P:m*R/(h/warm+c/cool) };
  };
  let work = 0, hot = 0;
  for (let i=0;i<n;++i) {
    const a = at(i*2*Math.PI/n), b = at((i+1)*2*Math.PI/n);
    work += (a.P+b.P)/2*(b.V-a.V);
    hot += (a.P+b.P)/2*(b.h-a.h);
  }
  return { at, work, hot, m, mean:Array.from({length:720},(_,i)=>at(i*Math.PI/360).P).reduce((a,b)=>a+b)/720 };
}

test("the pancake engine agrees with its own drawing in SI units", () => {
  for (const settings of [{warm:360,cool:293,lead:90},{warm:400,cool:265,lead:60},{warm:320,cool:300,lead:120}]) {
    const path = pancakeStirling({...settings,regeneration:100}), {at,work,hot,m,mean} = direct(settings);
    close(mean,101325,1e-6);
    for (const t of [0,.3,1.1,2.7,3.9]) {
      const s = path.at(t), d = at(s.angle);
      close(s.P*1000,d.P,1e-10);
      close(s.v*m,d.V,1e-12);
    }
    close(path.W*path.charge,work,1e-6);
    close(path.heat*path.charge,hot,1e-6);
    // With perfect recovery this reversible cycle reaches the Carnot limit.
    close(path.efficiency,path.carnot,1e-8);
  }
});

test("only the power piston changes the volume, and the energy adds up", () => {
  const path = pancakeStirling();
  for (let i=0;i<=40;++i) {
    const s = path.at(i/10), room = 101.325*(s.v-path.states[0].v);
    close(s.v,path.vMin+(path.vMax-path.vMin)*s.power,1e-12);
    close(s.Q,s.u-path.states[0].u+s.stored+s.W);
    close(s.kinetic,path.states[0].kinetic+path.charge*(s.W-room)-s.loadWork,1e-12);
  }
  close(path.states[4].kinetic,path.states[0].kinetic);
  const [less,more] = [320,380].map(warm => pancakeStirling({warm}).W);
  assert.ok(0<less && less<path.W && path.W<more);
});

test("the wheel keeps turning at every corner of the settings", () => {
  const {hot,cold,inertia} = pancakeLimits;
  for (const warm of hot) for (const cool of cold) for (const disc of inertia) for (const lead of [60,90,120]) {
    const path = pancakeStirling({warm,cool,disc,lead});
    let low = Infinity, high = -Infinity;
    for (let i=0;i<=2000;++i) { const {rpm} = path.at(i/500); low=Math.min(low,rpm); high=Math.max(high,rpm); }
    assert.ok(low>250 && high<350);
    assert.ok(Math.abs(path.minRpm-low)<.01 && Math.abs(path.maxRpm-high)<.01);
  }
  for (const bad of [{warm:500},{cool:200},{disc:0},{disc:NaN},{lead:20}]) assert.throws(() => pancakeStirling(bad),RangeError);
});

test("one drawing serves every view, and both rods end on the crank", () => {
  for (const lead of [60,90,120]) {
    const path = pancakeStirling({lead});
    for (let i=0;i<16;++i) {
      const gas = path.at(i/4), frame = {path,gas,t:i/4,leg:Math.floor(i/4)};
      const views = [undefined,cameraState(0,0,false),cameraState(0,0,true),cameraState(160,-90,true)];
      for (const camera of views) {
        const {model,notes,c} = pancakeSpace({...frame,camera});
        assert.doesNotMatch(model+notes,/NaN|undefined|Infinity/);
        for (const part of ["pancake-chamber","regenerator","power-cylinder","transfer-duct","flywheel"]) assert.ok(model.includes(part),part);
        // Flat sees the wheel edge on, so there is nothing to turn.
        assert.equal(model.includes("wheel-handle"),!!camera);
        if (camera) assert.equal(c.hit(...c.pt([20,0,-15]),1,0)?.every((x,j) => Math.abs(x-[20,0,-15][j])<.05) ?? true,true);
      }
      // The wrist, the pin and the shaft make a triangle with the real rod lengths.
      const a = Math.PI/2+gas.angle, d = a+lead*Math.PI/180, {radius:r,powerRod:L,displacerRod:D} = pancake;
      close(Math.hypot(r*Math.cos(a),-L-r+2*r*gas.power+r*Math.sin(a)),L,1e-12);
      close(Math.hypot(r*Math.cos(d),-D-r+2*r*gas.displacer+r*Math.sin(d)),D,1e-12);
      // The closed end of the power cylinder stands on the cold plate.
      close(-L-r-5-pancake.powerGap,pancake.top,1e-12);
      assert.match(pancakeStage(frame),/Pancake Stirling engine/);
    }
  }
});

test("the power cylinder is in the middle of the plate and the displacer rod to one side", () => {
  const path = pancakeStirling(), {c,model} = pancakeSpace({path,gas:path.at(1)});
  // In Flat the plate spans the picture. Find the centre line of the cylinder on it.
  const plate = [[0,plateAt.middle-pancake.chamber,pancake.top],[0,plateAt.middle+pancake.chamber,pancake.top]].map(c.pt);
  const [left,right] = plate.map(p => p[0]), at = y => (c.pt([0,y,0])[0]-left)/(right-left);
  close(at(plateAt.middle),.5,1e-3);
  // The displacer rod meets the displacer inside its rim. Nothing on the shaft collides.
  assert.ok(Math.abs(plateAt.liftAt-plateAt.middle)<pancake.displacer-7);
  assert.ok(plateAt.liftAt<plateAt.standY && plateAt.standY<0 && plateAt.middle-pancake.bore>4);
  // The cylinder is drawn about that line, clear of the displacer rod.
  const shape = model.slice(model.indexOf("power-cylinder"));
  assert.ok(shape.includes(String(c.pt([0,plateAt.middle,0])[0])));
});
