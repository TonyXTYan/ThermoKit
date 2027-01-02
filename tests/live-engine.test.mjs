import test from "node:test";
import assert from "node:assert/strict";
import { prepare, held, revolve, atRest, resistance, rigs } from "../js/engine-dynamics.js";
import { LiveEngine, RunningMap, torques } from "../js/live-engine.js";
import { meetings, mapPlan, acrossKeys, settingsAt, mapChart } from "../labs/live-plots.js";
import { gammaStirling } from "../js/gamma.js";
import { pancakeStirling } from "../js/pancake.js";
import { syringeStirling } from "../js/syringes.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const close = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance*Math.max(1e-12,Math.abs(b)), `${a} and ${b}`);
const ideal = { gamma:gammaStirling, pancake:pancakeStirling, syringes:syringeStirling }, drives = Object.keys(ideal);
const walls = { gamma:{hot:900,cold:300,inertia:.08}, pancake:{hot:360,cold:293,inertia:4e-4}, syringes:{hot:550,cold:305,inertia:6e-4} };
const lab = labs.find(d => d.name==="stirling");
const settings = (drive, more={}) => new Run(lab,{drive,physics:"real",...more}).params;
const live = (drive, more) => new LiveEngine(settings(drive,more),ideal[drive]);

test("with very good heat transfer and no leak it is the ideal engine", () => {
  for (const drive of drives) for (const recovery of [0,80,100]) {
    const engine = prepare(drive,{...walls[drive],lead:90,recovery,load:0,film:1e5}), path = ideal[drive]({regeneration:recovery});
    engine.rig = {...engine.rig,leak:0};
    const turn = held(engine,60,{n:360});
    close(turn.gasWork,path.W*path.charge,4e-3);
    // The regenerator has a finite capacity, so its ends swing a little.
    close(turn.heatIn,path.heat*path.charge,recovery===100 ? .06 : .02);
    assert.ok(turn.gasWork/turn.heatIn<path.carnot);
  }
});

test("less time for heat means less work, and no heat means none", () => {
  for (const drive of drives) {
    const engine = prepare(drive,{...walls[drive],lead:90,recovery:80,load:0}), rated = rigs[drive].rated;
    const work = [1,2,4].map(k => held(engine,k*rated).gasWork);
    assert.ok(work[0]>work[1] && work[1]>work[2]);
    // Hardly any heat gets in, so the wheel has to work on the air.
    engine.set.film *= .01;
    const y = atRest(engine.rig,engine.set,rated);
    for (let i=0;i<600;++i) revolve(engine,y,{speed:rated*Math.PI/30,keep:false,n:90});
    assert.ok(revolve(engine,y,{speed:rated*Math.PI/30,keep:false}).totals.gasWork<0);
  }
});

test("the quick way to the turn that repeats agrees with waiting for it", () => {
  for (const drive of drives) for (const film of [.25,1,3]) for (const k of [.2,1,2]) {
    const engine = prepare(drive,{...walls[drive],lead:90,recovery:80,load:0}), rpm = k*rigs[drive].rated, y = atRest(engine.rig,engine.set,rpm);
    engine.set.film *= film;
    let work = 0;
    for (let i=0;i<1200;++i) work = revolve(engine,y,{speed:rpm*Math.PI/30,keep:false,n:120}).totals.gasWork;
    const quick = held(engine,rpm).gasWork;
    if (work>0) close(quick,work,2e-3);
    else assert.ok(quick<0);
  }
});

test("energy is conserved in the air, the regenerator and the wheel", () => {
  for (const drive of drives) for (const load of [0,40,90]) {
    const engine = live(drive,{load});
    for (let turn=0;turn<6 && !engine.stalled;++turn) {
      const { path } = engine, first = path.at(0), b = path.budget;
      for (let t=.1;t<4;t+=.3) {
        const s = path.at(t);
        // Leaked air takes its energy along, which coldHeat counts.
        assert.ok(Math.abs(s.Q-s.W-(s.u-first.u)-s.stored)<2e-5*path.heat);
      }
      close(b.work,b.friction+b.electric+b.coil+b.wheel,1e-5);
      assert.ok(b.electric<path.carnot*b.heatIn);
      engine.run(path.seconds*1.0001);
    }
  }
});

test("the speed settles where the torques meet", () => {
  for (const drive of drives) for (const load of [0,30,80]) {
    const engine = live(drive,{load,push:200});
    engine.settle();
    assert.equal(engine.stalled,false);
    assert.ok(Math.abs(engine.path.budget.wheel)<3e-3*engine.path.budget.work);
    const speeds = Array.from({length:60},(_,i) => rigs[drive].rated*.08*(i+1)), balance = meetings(torques(engine.params,speeds)).findLast(m => m.steady);
    // A light wheel swings within a turn, which the steady speeds leave out.
    const { minRpm, maxRpm, meanRpm } = engine.path;
    close(meanRpm,balance.rpm,.01+.25*(maxRpm-minRpm)/meanRpm);
  }
});

test("a load in between gives the most electricity", () => {
  for (const drive of drives) {
    const power = [5,30,90].map(load => { const e = live(drive,{load,push:200}); e.settle(); return e.stalled ? 0 : e.path.budget.electric/e.path.seconds; });
    assert.ok(power[1]>power[0] && power[1]>power[2]);
  }
  const drag = resistance(rigs.gamma,prepare("gamma",{...walls.gamma,lead:90,recovery:80,load:25}).set,50);
  close(drag.electric/(drag.electric+drag.coil),.75);
});

test("settings act on the running engine, and it can stop and start again", () => {
  const run = new Run(lab,{drive:"syringes",physics:"real"}), engine = run.frame.live;
  engine.settle();
  const before = engine.path.meanRpm;
  assert.equal(run.set({flame:520}),"kept");
  assert.equal(run.frame.live,engine);
  // It keeps running where the same push would not have started it.
  engine.settle();
  assert.ok(!engine.stalled && engine.path.meanRpm<before);
  engine.push();
  engine.settle();
  assert.equal(engine.stalled,true);
  assert.equal(engine.path.at(4).rpm,0);
  assert.equal(engine.frame().gas.rpm,0);
  run.set({flame:600});
  engine.push();
  engine.settle();
  assert.ok(engine.path.meanRpm>before);
  // The ideal engine has no memory.
  run.set({physics:"ideal"});
  assert.equal(run.frame.live,undefined);
});

test("the wheel stands without a push, and a kick or a hand changes its speed", () => {
  for (const drive of drives) {
    const engine = live(drive,{push:0});
    engine.run(5);
    assert.ok(engine.stalled && engine.frame().gas.rpm===0 && engine.seconds===0);
    // A kick from rest is the same as the push of that speed.
    const pushed = live(drive,{push:150});
    engine.kick(150);
    close(engine.path.meanRpm,pushed.path.meanRpm,1e-12);
    engine.run(.4*engine.path.seconds);
    const before = engine.frame().gas.rpm;
    engine.kick(40);
    // To the nearest sample of the turn.
    close(engine.frame().gas.rpm,before+40,.02);
    const b = engine.path.budget;
    close(b.work,b.friction+b.electric+b.coil+b.wheel,1e-5);
    engine.stop();
    assert.ok(engine.stalled && engine.frame().gas.rpm===0);
    const t = engine.t;
    // New settings do not start an engine that stands.
    engine.set({...engine.params,load:0},["load"]);
    assert.ok(engine.stalled && engine.t===t);
    assert.ok(engine.history.every(([s,rpm],i,all) => rpm>=0 && (!i || s>=all[i-1][0])));
  }
});

test("no change of settings breaks a running engine", () => {
  let seed = 7;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
  for (const drive of drives) {
    const params = { drive, physics:"real" }, run = new Run(lab,params), fits = key => !["drive","physics"].includes(key) && lab.params[key].when?.(run.params)!==false;
    const keys = Object.keys(lab.params).filter(fits);
    for (let i=0;i<700;++i) {
      const key = i%4 ? keys[Math.floor(random()*keys.length)] : "lead", { min, max } = lab.params[key];
      run.set({[key]:random()<.3 ? (random()<.5 ? min : max) : min+random()*(max-min)});
      const engine = run.frame.live, next = random();
      if (next<.15) engine.kick(); else if (next<.2) engine.stop(); else engine.run(.3*random());
      run.seek(engine.t);
      for (const t of [0,engine.t,4]) for (const [name,value] of Object.entries(engine.path.at(t)))
        assert.ok(typeof value!=="number" || Number.isFinite(value),`${drive} ${name} after ${key}`);
      // The air stays near the walls that heat and cool it, so the plot stays in its frame.
      const { hotT, coldT, P } = run.frame.gas;
      assert.ok(hotT<4000 && coldT>90 && P>5 && P<4000,`${drive} ${hotT} ${coldT} ${P} after ${key}`);
      assert.doesNotMatch(lab.pictures.chart(run.frame,"pv"),/NaN|undefined|Infinity/);
    }
  }
});

test("a change starts a new curve, which is whole after one turn", () => {
  const engine = live("pancake");
  engine.settle();
  assert.equal(engine.trace(),null);
  engine.run(.4*engine.path.seconds);
  engine.set({...engine.params,lead:70},["lead"]);
  const t = engine.t;
  assert.deepEqual(engine.trace().map(part => [part.from,part.to]),[[t,t]]);
  engine.run(.9*engine.path.seconds);
  assert.equal(engine.trace().length,2);
  engine.run(.2*engine.path.seconds);
  assert.equal(engine.trace(),null);
  engine.stop();
  assert.ok(engine.frame().whole);
});

test("the map agrees with running the engine at its settings", () => {
  for (const drive of drives) {
    const p = settings(drive), hot = {gamma:"hot",pancake:"warm",syringes:"flame"}[drive], {min,max} = lab.params[hot];
    for (const across of Object.keys(acrossKeys)) {
      const plan = mapPlan(p,across,[min,max]), map = new RunningMap(p,across,[plan.values[2],plan.values[9]],plan.temperatures);
      assert.doesNotMatch(mapChart({map,params:p}),/NaN|undefined/);
      map.work(1e5);
      assert.ok(map.done);
      assert.doesNotMatch(mapChart({map,params:p}),/NaN|undefined/);
      for (const column of map.columns) {
        assert.ok(column.keep<=column.start);
        const near = .02*(max-min);
        for (const [T,runs] of [[column.start+near,true],[column.start-near,false]]) {
          if (!(T>min && T<max)) continue;
          const e = live(drive,{[across]:column.value,[hot]:T});
          e.settle();
          assert.equal(!e.stalled,runs,`${drive} ${across} ${column.value} at ${T}`);
        }
      }
    }
    const plan = mapPlan(p,"load",[min,max]), map = new RunningMap(p,"load",plan.values,plan.temperatures);
    const found = settingsAt(map,(82+484)/2,(48+254)/2);
    close(found.value,45);
    close(found.temperature,(min+max)/2);
    assert.equal(settingsAt(map,20,100),null);
  }
});

test("a harder push starts the syringes at a lower temperature", () => {
  const start = push => { const p = settings("syringes",{push}), map = new RunningMap(p,"load",[20],[400,500,600,700]); map.work(1e5); return map.columns[0].start; };
  assert.ok(start(20)>start(60)+15 && start(60)>start(120)+15);
});

test("the samples of a turn do not depend much on their number", () => {
  for (const drive of drives) {
    const engine = prepare(drive,{...walls[drive],lead:90,recovery:80,load:20}), end = n => { const y = atRest(engine.rig,engine.set,100); revolve(engine,y,{keep:false,n}); return y; };
    const [a,b] = [end(360),end(1440)];
    for (const i of [0,1,2,3,4,5]) close(a[i],b[i],3e-6);
  }
});
