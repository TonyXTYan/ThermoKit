import test from "node:test";
import assert from "node:assert/strict";
import { discs, excess, filled, secondVirial, bondEnergy } from "../js/discs.js";
import { expansion, places, volumeGain } from "../js/mixing.js";
import { mixing } from "../labs/mixing.js";
import { galleryRun } from "../labs/recording.js";
import { Run, randomFrom } from "../labs/kit/run.js";

const close = (a,b,tol=1e-12) => assert.ok(Math.abs(a-b)<=tol,a+" vs "+b);

test("discs never overlap and every event conserves the energy", () => {
  for (const [well,cut,na] of [[0,.5,60],[1,.5,60],[1,.2,120],[.4,.8,96]]) {
    const count = 120, gas = discs({count,na,cut,well},randomFrom(11)), before = gas.energy;
    for (const t of [0,.01,.3,1.7]) {
      gas.run(t);
      const at = gas.places(t);
      for (let i=0;i<count;i++) {
        const u = at.u[i], v = at.v[i];
        assert.ok(u>=0 && u<=1 && v>=0 && v<=1);
        if (t===0) assert.ok(i<na ? u<=cut : u>=cut);
        for (let j=0;j<i;j++) assert.ok(Math.hypot(u-at.u[j],(v-at.v[j])/2)>gas.d*(1-1e-9));
      }
      close(gas.energy,before,1e-12);
      if (!well) close(gas.warming,0,1e-12);
    }
  }
});

test("hard discs collide at the rate of kinetic theory", () => {
  // Count changes of velocity that no wall can make: both components move.
  const count = 400, gas = discs({count,na:200,cut:.5,well:0},randomFrom(5)), step = 2e-4;
  let hits = 0, last = gas.save().state;
  for (let k=1;k<=5000;k++) {
    gas.run(k*step);
    const now = gas.save().state;
    for (let i=0;i<count;i++) if (Math.abs(now[2][i])!==Math.abs(last[2][i]) && Math.abs(now[3][i])!==Math.abs(last[3][i])) hits++;
    last = now;
  }
  // Enskog: 2√(πT) n d g(d) per disc, g = (1−7η/16)/(1−η)², at the temperature
  // of this sample. Centres reach the walls, where a share 1/π of the
  // directions is lost within one diameter, along a perimeter of 3.
  const rate = 2*Math.sqrt(Math.PI*gas.energy)*2*count*gas.d*(1-7*filled/16)/(1-filled)**2*(1-6*gas.d/Math.PI);
  close(hits/count/rate,1,.03);
});

test("the excluded volume matches the virial series and its own equation of state", () => {
  for (const eta of [1e-4,1e-3]) close(excess(eta)/eta,2,3*eta);
  // The slope of the excess free energy is (Z−1)/η.
  for (const eta of [.05,.1,.25]) {
    const h = 1e-5;
    close((excess(eta+h)-excess(eta-h))/(2*h),((1+eta*eta/8)/(1-eta)**2-1)/eta,1e-8);
  }
  close(secondVirial(0),Math.PI/2);
  assert.ok(secondVirial(1)<0);
  close(volumeGain("vacuum",80,.5),80*(excess(.1)-excess(.05)));
  for (const mode of ["distinct","same"]) assert.equal(volumeGain(mode,80,.5),0);
});

test("attraction cools a free expansion by the energy of the broken bonds", () => {
  const count = 80, runs = 60;
  const mean = (well,na) => {
    let total = 0;
    for (let seed=0;seed<runs;seed++) {
      const gas = discs({count,na,cut:.5,well},randomFrom(seed));
      for (const t of [3,4,5]) { gas.run(t); total += gas.warming/(3*runs); }
    }
    return total;
  };
  const well = .3, cooling = mean(well,count);
  // At a new temperature T both the depth and the energy scale with 1/T.
  const bond = (eta,T) => T*bondEnergy(eta,well/T);
  close(cooling,bond(2*filled,1)-bond(filled,1+cooling),.012);
  // The same density on both sides leaves the temperature where it was.
  close(mean(well,count/2),0,.01);
});

test("a saved state replays the same collisions bit for bit", () => {
  for (const attract of [0,1]) {
    const params = {mode:"distinct",count:80,left:35,collide:"on",attract};
    const a = expansion(params,{random:randomFrom(8)}), b = expansion(params,{random:randomFrom(8)});
    a.advance(1.33);
    assert.equal(b.load(JSON.parse(JSON.stringify(a.save()))),true);
    a.advance(4); b.advance(4);
    assert.deepEqual(a.frame().u,b.frame().u);
    const data = a.save();
    for (const bad of [{t:1},{...data,state:data.state.slice(1)},{...data,state:data.state.map(s=>s.map(()=>"0"))},
      {...data,pairs:[-1,2]},{...data,pairs:[2,1]},{...data,pairs:[1]},{...data,pairs:Array.from({length:17},(_,k)=>[1,k+2]).flat()},{...data,state:data.state.map(s=>s.map(()=>9))}]) assert.equal(b.load(bad),false);
  }
});

test("rewinding, stepping and sharing interacting gases give one trajectory", () => {
  const params = {collide:"on",attract:.5,count:40};
  const live = galleryRun(mixing,params,{seed:3}), direct = new Run(mixing,params,{seed:3});
  for (let k=0;k<90;k++) live.advance(.0801);
  const t = live.t, {u} = live.frame;
  live.seek(t-3);
  live.seek(t);
  assert.deepEqual(live.frame.u,u);
  const options = new URLSearchParams({t});
  live.recording.write(options);
  assert.ok(options.has("checkpoint"));
  const shared = galleryRun(mixing,params,{seed:3});
  shared.recording.open(options);
  assert.deepEqual(shared.frame.u,u);
  live.seek(5.5); direct.seek(5.5);
  assert.deepEqual(live.frame.u,direct.frame.u);
});

test("the number of particles is free, within what each model can follow", () => {
  const most = given => new Run(mixing,{count:1e9,...given},{seed:1}).params.count;
  assert.equal(most({collide:"on"}),10000);
  assert.equal(most({collide:"on",attract:.5}),1000);
  const run = new Run(mixing,{count:1e6},{seed:1});
  assert.equal(run.params.count,1e6);
  run.seek(.5);
  const {la,lb} = run.frame, {u} = places(run.frame);
  assert.equal(u.reduce((n,x)=>n+(x<.5),0),la+lb);
  const few = new Run(mixing,{count:1234},{seed:1}).frame;
  assert.equal(mixing.pictures.stage(few).match(/h0/g).length,1234);
  assert.doesNotMatch(mixing.pictures.stage({...few,canvas:true}),/h0|<circle/);
});
