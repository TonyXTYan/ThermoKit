import test from "node:test";
import assert from "node:assert/strict";
import { discs, place, excess, filled, secondVirial, bondEnergy } from "../js/discs.js";
import { expansion, places, volumeGain, fillOf } from "../js/mixing.js";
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

for (const [fill,step] of [[.05,2e-4],[.25,5e-5]]) test("hard discs filling "+fill+" collide at the rate of kinetic theory", () => {
  // Count changes of velocity that no wall can make: both components move.
  const count = 400, gas = discs({count,na:200,cut:.5,well:0,fill},randomFrom(5)), steps = 5000;
  let hits = 0, last = gas.save().state;
  for (let k=1;k<=steps;k++) {
    gas.run(k*step);
    const now = gas.save().state;
    for (let i=0;i<count;i++) if (Math.abs(now[2][i])!==Math.abs(last[2][i]) && Math.abs(now[3][i])!==Math.abs(last[3][i])) hits++;
    last = now;
  }
  // Enskog: 2√(πT) n d g(d) per disc, g = (1−7η/16)/(1−η)², at the temperature
  // of this sample. Centres reach the walls, where a share 1/π of the
  // directions is lost within one diameter, along a perimeter of 3.
  const rate = 2*Math.sqrt(Math.PI*gas.energy)*2*count*gas.d*(1-7*fill/16)/(1-fill)**2*(1-6*gas.d/Math.PI);
  close(hits/count/(steps*step)/rate,1,.05);
});

test("larger particles keep apart, collide more and fill what the lab says", () => {
  for (const [dim,fill] of [["2",.4],["3",.3]]) for (const given of [{mode:"distinct",left:50},{mode:"vacuum",left:20},{mode:"vacuum",left:20,attract:.5}]) {
    const dims = +dim, run = new Run(mixing,{dim,collide:"on",count:120,...given,size:9},{seed:6});
    const {size} = run.params, share = given.mode==="vacuum" ? .2 : 1;
    assert.ok(fillOf(size,dims)<=fill*share+1e-9 && fillOf(size+.05,dims)>fill*share-1e-9);
    run.seek(.6);
    const {u,v,w,diameter:d,fill:filled} = run.frame;
    close(filled,dims===3 ? 120*Math.PI*d**3/6/.25 : 120*Math.PI*d*d/4/.5,1e-12);
    for (let i=0;i<120;i++) for (let j=0;j<i;j++) {
      assert.ok(Math.hypot(u[i]-u[j],(v[i]-v[j])/2,w ? (w[i]-w[j])/2 : 0)>d*(1-1e-9));
    }
    // A link keeps the size.
    assert.equal(new Run(mixing,{...run.params},{seed:6}).params.size,size);
  }
  // The smallest gas on the fullest side still finds its places.
  for (let seed=0;seed<200;seed++) new Run(mixing,{dim:"3",mode:"vacuum",left:20,count:12,collide:"on",size:9},{seed});
  for (const dim of ["2","3"]) for (const left of [20,45,80]) for (const count of [10,13,40,300]) for (let seed=0;seed<10;seed++) {
    new Run(mixing,{dim,left,count,collide:"on",size:9},{seed});
  }
  assert.equal(new Run(mixing,{},{seed:1}).params.size,1);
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

test("spheres keep their energy and distance in three dimensions, and the fourth wall of 2D stays flat", () => {
  for (const [well,cut,na] of [[0,.5,60],[.5,.2,120],[.3,.8,96]]) {
    const count = 120, gas = discs({count,na,cut,well,dims:3},randomFrom(11)), before = gas.energy;
    for (const t of [0,.3,1.7]) {
      gas.run(t);
      const {u,v,w} = gas.places(t);
      assert.ok([u,v,w].every(a=>a.every(p=>p>=0 && p<=1)));
      for (let i=0;i<count;i++) for (let j=0;j<i;j++) {
        assert.ok(Math.hypot(u[i]-u[j],(v[i]-v[j])/2,(w[i]-w[j])/2)>gas.d*(1-1e-9));
      }
      close(gas.energy,before,1e-12);
    }
  }
  const flat = discs({count:50,na:25,cut:.5,well:.5},randomFrom(1));
  flat.run(1);
  assert.equal(flat.places(1).w,undefined);
  assert.equal(flat.save().state.length,5);
});

test("a 3D gas with attraction cools by the virial energy, less what the walls take away", () => {
  const count = 150, runs = 40, well = .2;
  let total = 0, d;
  for (let seed=0;seed<runs;seed++) {
    const gas = discs({count,na:count,cut:.5,well,dims:3},randomFrom(seed),"rust");
    d = gas.d;
    for (const t of [3,4,5]) { gas.run(t); total += gas.warming/(3*runs); }
  }
  // Centres reach the walls. Averaged over the box, a shell from d to λd loses
  // 3(λ⁴−1)/(16(λ³−1)) d times the area of the walls over the volume.
  const lost = (area,volume) => 3*(1.5**4-1)/(16*(1.5**3-1))*d*area/volume;
  const bond = (eta,T,loss) => T*bondEnergy(eta,well/T,1.5,3)*(1-loss);
  // Each particle has 3/2 kT, hence the 2/3.
  close(total,2/3*(bond(.1,1,lost(1.5,.125))-bond(.05,1+total,lost(2.5,.25))),.008);
});

test("free particles in three dimensions spread evenly in every direction", () => {
  const run = new Run(mixing,{dim:"3",count:60000},{seed:4});
  run.seek(6);
  const at = places(run.frame);
  for (const a of [at.u,at.v,at.w]) {
    close(a.reduce((s,p)=>s+p,0)/a.length,.5,.006);
    close(a.reduce((s,p)=>s+(p-.5)**2,0)/a.length,1/12,.002);
  }
  const {start} = run.frame, rms = (a,scale) => Math.sqrt(a.reduce((s,v)=>s+(v*scale)**2,0)/a.length);
  for (const [a,scale] of [[start.du,1],[start.dv,.5],[start.dw,.5]]) close(rms(a,scale),1,.01);
  // The ideal gain depends on the volumes alone.
  close(run.frame.ds,new Run(mixing,{count:60000},{seed:4}).frame.ds,0);
});

test("nothing acts through the closed partition, and attraction across it begins when it is lifted", () => {
  const near = (gas,i,j,t=0) => { const {u,v,w} = gas.places(t); return Math.hypot(u[i]-u[j],(v[i]-v[j])/2,w ? (w[i]-w[j])/2 : 0); };
  let across = 0;
  for (const engine of ["js","rust"]) for (const dims of [2,3]) for (const well of [0,.5]) {
    const count = 120, na = 60, cut = .5, settings = {count,na,cut,well,dims,fill:.2};
    const gas = discs(settings,randomFrom(5),engine), {state,pairs} = gas.save();
    // Each side still has the energy of motion that it was given.
    const moving = ([,,vx,vy,,,vz],a,b) => { let e = 0; for (let i=a;i<b;i++) e += vx[i]**2+vy[i]**2+(vz?.[i] ?? 0)**2; return e; };
    const given = place({...settings,d:gas.d},randomFrom(5));
    for (const side of [[0,na],[na,count]]) close(moving(state,...side),moving(given,...side),1e-9);
    for (let i=0;i<count;i++) assert.ok(i<na ? state[0][i]<=cut-gas.d/2+1e-12 : state[0][i]>=cut+gas.d/2-1e-12);
    // At the start every pair in reach is bound, also across the old partition, and no other pair.
    const bound = new Set(); for (let k=0;k<pairs.length;k+=2) bound.add(pairs[k]*count+pairs[k+1]);
    for (let i=0;i<count;i++) for (let j=i+1;j<count;j++) {
      const r = near(gas,i,j);
      assert.ok(r>gas.d*(1-1e-9));
      if (Math.abs(r-1.5*gas.d)>1e-9) assert.equal(bound.has(i*count+j),well>0 && r<1.5*gas.d);
      if (i<na && j>=na && r<1.5*gas.d) across++;
    }
    const before = gas.energy;
    gas.run(.5);
    close(gas.energy,before,1e-12);
    assert.ok(gas.left(.5,cut)[1]>0,"and the gases mix");
  }
  assert.ok(across>0,"some pairs face each other across the partition");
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
      {...data,pairs:[-1,2]},{...data,pairs:[2,1]},{...data,pairs:[1]},{...data,pairs:Array.from({length:33},(_,k)=>[1,k+2]).flat()},{...data,state:data.state.map(s=>s.map(()=>9))}]) assert.equal(b.load(bad),false);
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
  assert.equal(new Run(mixing,{dim:"3",collide:"on",attract:1},{seed:1}).params.attract,.5);
  const run = new Run(mixing,{count:1e6},{seed:1});
  assert.equal(run.params.count,1e6);
  run.seek(.5);
  const {la,lb} = run.frame, {u} = places(run.frame);
  assert.equal(u.reduce((n,x)=>n+(x<.5),0),la+lb);
  const few = new Run(mixing,{count:1234},{seed:1}).frame;
  assert.equal(mixing.pictures.stage(few).match(/h0/g).length,1234);
  assert.doesNotMatch(mixing.pictures.stage({...few,canvas:true}),/h0|<circle/);
});
