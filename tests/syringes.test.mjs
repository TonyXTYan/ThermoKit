import test from "node:test";
import assert from "node:assert/strict";
import { syringeStirling, syringes, syringeLimits } from "../js/syringes.js";
import { syringeSpace, syringeStage } from "../labs/syringes.js";
import { cameraState } from "../labs/space.js";

const close = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)), `${a} and ${b}`);

// The engine again in SI units from its drawing, without the shared model.
function direct({flame,shade,lead}, charge, n=20000) {
  const s = syringes, u = s.unit/1000, area = R => Math.PI*(R*u)**2, m = charge/1000, R = 287;
  const out = a => s.rod+s.radius-s.radius*Math.cos(a)-Math.sqrt(s.rod**2-(s.radius*Math.sin(a))**2);
  const half = lead*Math.PI/360, tip = area(s.tube)*s.tip*u;
  const at = a => {
    const h = area(s.bore)*(s.gap+out(a+half))*u+tip;
    const c = area(s.bore)*(s.gap+out(a-half))*u+tip+area(s.tube)*s.tubeLength*u+area(s.wool)*s.woolLength*u*s.pores;
    return { h, V:h+c, P:m*R/(h/flame+c/shade) };
  };
  let work = 0, hot = 0, mean = 0;
  for (let i=0;i<n;++i) {
    const a = at(i*2*Math.PI/n), b = at((i+1)*2*Math.PI/n);
    work += (a.P+b.P)/2*(b.V-a.V); hot += (a.P+b.P)/2*(b.h-a.h); mean += a.P/n;
  }
  return { at, work, hot, mean, m };
}

test("the syringe engine agrees with its own drawing in SI units", () => {
  for (const settings of [{flame:550,shade:305,lead:90},{flame:700,shade:275,lead:60},{flame:400,shade:350,lead:120}]) {
    const path = syringeStirling({...settings,regeneration:100}), {at,work,hot,mean,m} = direct(settings,path.charge);
    for (const t of [0,.3,1.1,2.7,3.9]) {
      const s = path.at(t), d = at(s.angle);
      close(s.P*1000,d.P,1e-9);
      close(s.v*m*1e6,d.V*1e6,1e-9);
    }
    close(mean,101325,1e-6);
    close(path.W*path.charge,work,1e-5);
    close(path.heat*path.charge,hot,1e-5);
    close(path.efficiency,path.carnot,1e-8);
  }
});

test("both pistons change the volume, which is smallest at 0° and largest at 180°", () => {
  for (const lead of [60,90,120]) {
    const path = syringeStirling({lead}), swept = (path.at(1).v-path.vMin)/(path.at(1).power+path.at(1).displacer-path.at(0).power-path.at(0).displacer);
    for (let i=0;i<=400;++i) {
      const s = path.at(i/100);
      assert.ok(s.v>=path.vMin-1e-12 && s.v<=path.vMax+1e-12);
      close(s.v-path.vMin,swept*(s.power+s.displacer-path.at(0).power-path.at(0).displacer),1e-9);
      close(s.Q,s.u-path.states[0].u+s.stored+s.W);
      close(s.v,path.at(4-i/100).v,1e-12);
    }
    close(path.at(0).power,path.at(0).displacer,1e-12);
    // The hot piston is ahead.
    assert.ok(path.at(1).displacer>path.at(1).power && path.W>0);
  }
});

test("the wheel keeps turning at every corner of the settings", () => {
  const {hot,cold,inertia} = syringeLimits;
  for (const flame of hot) for (const shade of cold) for (const lid of inertia) for (const lead of [60,90,120]) {
    const path = syringeStirling({flame,shade,lid,lead});
    let low = Infinity, high = -Infinity;
    for (let i=0;i<=1000;++i) { const {rpm} = path.at(i/250); low=Math.min(low,rpm); high=Math.max(high,rpm); }
    assert.ok(low>300 && high<500);
    assert.ok(Math.abs(path.minRpm-low)<.02 && Math.abs(path.maxRpm-high)<.02);
  }
  for (const bad of [{flame:1200},{shade:100},{lid:0},{lid:NaN},{lead:20}]) assert.throws(() => syringeStirling(bad),RangeError);
});

test("the drawing keeps both pistons in their barrels and both rods on the crank in every view", () => {
  const {radius:r,rod,plunger,gap,barrel} = syringes, closed = -rod-r-plunger-gap;
  for (const lead of [60,90,120]) {
    const path = syringeStirling({lead}), half = lead*Math.PI/360;
    for (let i=0;i<16;++i) {
      const gas = path.at(i/4), frame = {path,gas,t:i/4,leg:Math.floor(i/4)};
      for (const camera of [undefined,cameraState(0,0,false),cameraState(0,0,true),cameraState(160,-60,true)]) {
        const {model,notes} = syringeSpace({...frame,camera});
        assert.doesNotMatch(model+notes,/NaN|undefined|Infinity/);
        assert.equal(model.match(/class="syringe"/g).length,2);
        assert.equal(model.match(/class="crank-link"/g).length,2);
        for (const part of ["regenerator","transfer-duct","flywheel","spirit-lamp"]) assert.ok(model.includes(part),part);
        assert.equal(model.includes("wheel-handle"),!!camera);
      }
      for (const [travel,angle] of [[gas.displacer,gas.angle+half],[gas.power,gas.angle-half]]) {
        const wrist = -rod-r+2*r*travel;
        close(Math.hypot(wrist+r*Math.cos(angle),r*Math.sin(angle)),rod,1e-12);
        assert.ok(wrist-plunger>=closed+gap-1e-9 && wrist-plunger<closed+barrel && wrist-4>closed+barrel);
      }
      assert.match(syringeStage(frame),/two glass syringes/);
    }
  }
});

test("the engine is the same with the other syringe hot, and turns the other way", () => {
  const one = syringeStirling({flame:600,shade:300}), other = syringeStirling({flame:300,shade:600});
  assert.ok(!one.swapped && other.swapped);
  for (const key of ["W","heat","efficiency","minRpm","maxRpm"]) assert.equal(one[key],other[key]);
  for (const T of [150,400,1100]) { const same = syringeStirling({flame:T,shade:T}); assert.ok(Math.abs(same.W)<1e-9 && Number.isFinite(same.minRpm)); }
});

test("the parts of a syringe are drawn from the far end to the near one",()=>{
  const path = syringeStirling(), frame = {path,gas:path.at(1),t:1};
  for (const [yaw,names] of [[-25,["thumb-plate","flange","glass","nozzle"]],[25,["nozzle","glass","flange","thumb-plate"]]]) {
    const {model,c} = syringeSpace({...frame,camera:{yaw,pitch:20}});
    const expected = c.eye[0]>0 ? ["nozzle","glass","flange","thumb-plate"] : ["thumb-plate","flange","glass","nozzle"];
    assert.deepEqual(names,expected,"each yaw shows its own end");
    for (const one of model.split('class="syringe"').slice(1)) assert.deepEqual(one.match(/class="(nozzle|glass|flange|thumb-plate)"/g).slice(0,4).map(it=>it.slice(7,-1)),expected);
  }
});
