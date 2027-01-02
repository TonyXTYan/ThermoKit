import test from "node:test";
import assert from "node:assert/strict";
import { prepare, held, revolve, atRest, resistance, rigs, rock, geometry } from "../js/engine-dynamics.js";
import { mapKeyOf, LiveEngine, RunningMap, torques, traced, kicksNeeded, limits, parked, scatter } from "../js/live-engine.js";
import { timeChart, curvesOf, traces, meetings, mapPlan, mapAxes, settingsAt, mapChart, torqueChart, liveTable } from "../labs/live-plots.js";
import { gammaStirling } from "../js/gamma.js";
import { pancakeStirling } from "../js/pancake.js";
import { syringeStirling } from "../js/syringes.js";
import { labs } from "../labs/models.js";
import { balance, systemSummary, systemMath } from "../labs/system-ui.js";
import { Run } from "../labs/kit/run.js";
import { handTools } from "../labs/hand-tools.js";
import { cameraState } from "../labs/space.js";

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
    engine.kick(150);
    close(engine.frame().gas.rpm,150);
    engine.run(.1);
    const before = engine.frame().gas.rpm;
    engine.kick(40);
    // To the nearest sample of the turn.
    close(engine.frame().gas.rpm,before+40,.02);
    const b = engine.path.budget;
    close(b.work,b.friction+b.electric+b.coil+b.wheel,2e-2);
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
      if (next>.8) engine.touch({hot:random()*1e3,cold:-random()*200,braked:random()<.3}); else if (next>.7) engine.touch({hot:0,cold:0,braked:false});
      if (next<.15) engine.kick(); else if (next<.2) engine.stop(); else engine.run(.3*random());
      run.seek(engine.t);
      for (const t of [0,engine.t,4]) for (const [name,value] of Object.entries(engine.path.at(t)))
        assert.ok(typeof value!=="number" || Number.isFinite(value),`${drive} ${name} after ${key}`);
      // The air stays near the walls that heat and cool it, so the plot stays in its frame.
      // A hard push on a light wheel expands it too fast for heat to follow, which cools it well below its wall.
      const { hotT, coldT, P } = run.frame.gas;
      assert.ok(hotT<4000 && coldT>.25*engine.engine.set.cold && P>3 && P<4000,`${drive} ${hotT} ${coldT} ${P} after ${key}`);
      assert.doesNotMatch(lab.pictures.chart(run.frame,"pv"),/NaN|undefined|Infinity/);
    }
  }
});

test("each side has its own heat transfer", () => {
  for (const drive of drives) {
    const speed = more => { const e = live(drive,{push:200,...more}); e.settle(); return e.path.meanRpm; }, usual = speed({});
    // Both are needed, and the two together are what one setting for both would do.
    assert.ok(speed({hotFilm:200})>usual && speed({coldFilm:200})>usual && speed({hotFilm:60})<usual && speed({coldFilm:60})<usual);
    const both = prepare(drive,{...walls[drive],lead:90,recovery:80,load:20}), split = prepare(drive,{...walls[drive],lead:90,recovery:80,load:20});
    both.set.film *= 2;
    split.set.hotFilm = split.set.coldFilm = 2*split.set.film;
    close(held(split,rigs[drive].rated).gasWork,held(both,rigs[drive].rated).gasWork);
  }
});

test("the speed plot keeps the swing within each turn", () => {
  for (const drive of drives) {
    const engine = live(drive);
    engine.settle();
    engine.run(.5*engine.path.seconds);
    const list = engine.history, { minRpm, maxRpm } = engine.path, lately = list.filter(([s]) => s>engine.seconds-2.2*engine.path.seconds).map(p => p[1]);
    close(Math.min(...lately),minRpm,4e-3);
    close(Math.max(...lately),maxRpm,4e-3);
    assert.ok(list.every(([s],i) => !i || s>=list[i-1][0]-1e-9));
    close(list.at(-1)[1],engine.frame().gas.rpm,1e-2);
    for (const span of ["recent","all"]) {
      const svg = timeChart({...engine.frame(),span}), d = svg.match(/trace-speed" d="M([^"]+)"/)[1].split("L").map(p => p.split(" ").map(Number));
      assert.doesNotMatch(svg,/NaN|undefined/);
      assert.ok(d.length<1000 && d.every(([x,y]) => x>=70 && x<=485 && y>=47 && y<=255));
      // In the last seconds the line goes up and down by the whole swing, in pixels.
      if (span==="recent" && drive==="syringes") assert.ok(Math.max(...d.slice(-60).map(p => p[1]))-Math.min(...d.slice(-60).map(p => p[1]))>60);
    }
  }
});

test("the powers against time add up to the joules of the turn", () => {
  for (const drive of drives) {
    const engine = live(drive);
    engine.settle();
    const { budget, seconds } = engine.path;
    engine.run(seconds*1.0001);
    const list = engine.past.slice(-25), sum = name => { const k = traced.indexOf(name); return list.slice(1).reduce((a,row,i) => a+(row[k]+list[i][k])/2*(row[0]-list[i][0]),0); };
    for (const name of ["heatIn","heatOut","work","friction","coil","electric"]) assert.ok(Math.abs(sum(name)-budget[name])<.03*Math.max(budget.heatIn*.05,Math.abs(budget[name])),`${drive} ${name} ${sum(name)} ${budget[name]}`);
    close(list[5][traced.indexOf("efficiency")],budget.electric/budget.heatIn,1e-3);
    // The generator gives most where the wheel is fastest.
    const e = traced.indexOf("electric"), order = list.toSorted((a,b) => a[1]-b[1]);
    assert.ok(order.at(-1)[e]>order[0][e]);
    const svg = timeChart({...engine.frame(),shown:Object.keys(traces)});
    assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    for (const name of Object.keys(traces)) assert.match(svg,new RegExp(`trace-${name}"`));
  }
});

test("each curve against time has its own scale", () => {
  for (const drive of drives) for (const span of ["turns","recent","all"]) {
    const engine = live(drive);
    engine.settle();
    const all = Object.keys(traces), frame = {...engine.frame(),span};
    for (const { key, points, ys, times } of curvesOf({...frame,shown:all}).curves) {
      const values = points.map(p => p[1]*times), low = Math.min(...values), high = Math.max(...values);
      assert.equal(ys.length,5);
      assert.ok(ys[0]<=low+1e-9 && ys.at(-1)>=high*(1-1e-6),`${drive} ${key} ${ys} ${low} ${high}`);
      // Even a small one fills a good part of the height, next to a large one.
      assert.ok(Math.max(high,0)-Math.min(low,key==="speed" && span!=="all" ? low : 0)>(key==="speed" ? .05 : .33)*(ys.at(-1)-ys[0]),`${drive} ${span} ${key} ${ys} ${low} ${high}`);
    }
    for (let count=1;count<=all.length;++count) {
      const svg = timeChart({...frame,shown:all.slice(0,count)});
      assert.equal((svg.match(/class="scale-/g) ?? []).length,count<=4 ? count : 0);
      assert.equal((svg.match(/class="trace-/g)).length,count);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    }
  }
});

test("the plot against time reads every curve where it is pointed at", () => {
  const engine = live("syringes"), all = Object.keys(traces);
  engine.settle();
  const frame = {...engine.frame(),span:"recent",seconds:4,shown:["speed"]}, last = engine.history.at(-1);
  assert.doesNotMatch(timeChart(frame),/class="cursor"/);
  assert.doesNotMatch(timeChart({...frame,pointer:20}),/class="cursor"/);
  // At the right edge it is now, and between two points it lies between them.
  assert.match(timeChart({...frame,pointer:484}),new RegExp(`${last[0].toFixed(3)} s`));
  const svg = timeChart({...frame,pointer:283}), time = Number(svg.match(/>([\d.]+) s<\/text>[^]*?Turn (\d+)/)[1]), said = Number(svg.match(/([\d.]+) rpm<\/text>\s*<\/g><\/g>/)[1]);
  close(time,last[0]-2,1e-3);
  const i = engine.history.findIndex(row => row[0]>time), near = [engine.history[i-1][1],engine.history[i][1]];
  assert.ok(said>=Math.min(...near)-.6 && said<=Math.max(...near)+.6,`${said} ${near}`);
  const many = timeChart({...frame,shown:all,pointer:200});
  assert.doesNotMatch(many,/NaN|undefined|Infinity/);
  for (const key of all) assert.ok(many.includes(`>${traces[key][0]}</text>`));
  // More curves are finer and fainter.
  const look = svg => { const [,w,o] = svg.match(/trace-speed"[^>]*stroke-width="([\d.]+)" opacity="([\d.]+)"/); return [Number(w),Number(o)]; };
  const looks = [1,3,9].map(count => look(timeChart({...frame,shown:all.slice(0,count)})));
  assert.ok(looks.every(([w,o],k) => !k || (w<looks[k-1][0] && o<looks[k-1][1])) && looks[2][0]>=1 && looks[2][1]>=.5);
  close(curvesOf(frame).long,4);
});

test("the power cylinder's arrow follows the air in it", () => {
  for (const physics of ["real","ideal"]) for (const drive of ["gamma","pancake"]) {
    const engine = live(drive);
    engine.settle();
    const path = physics==="real" ? engine.path : ideal[drive]();
    let early = 0;
    for (let i=1;i<160;++i) {
      const t = i/40, g = path.at(t), before = g.powerMass-path.at(t-.024).powerMass, after = path.at(Math.min(4,t+.024)).powerMass-g.powerMass, change = before+after;
      // Not where it turns round.
      if (before*after>0 && Math.abs(before)>1e-4 && Math.abs(after)>1e-4) assert.equal(g.powerFlow>0,change>0,`${physics} ${drive} ${t}`);
      // Near the end of the way out the air leaves while the piston still moves out.
      if (t<2 && change<0) ++early;
    }
    assert.ok(early>0,`${physics} ${drive}`);
  }
});

test("the lab opens with an engine that two quick kicks start and one does not", () => {
  const run = new Run(lab,lab.opens), { live } = run.frame, kick = count => { live.stop(); for (let i=0;i<count;++i) { if (i) live.run(.25); live.kick(); } live.run(20); return !live.stalled; };
  assert.ok(live.stalled);
  assert.equal(kicksNeeded(run.params,live.ideal),2);
  assert.equal(kick(1),false);
  assert.equal(kick(2),true);
  // It is in the part of the map where the engine only keeps running.
  const map = new RunningMap(run.params,"load",[30,40,50],[500,550,600]);
  map.work(1e5);
  assert.ok(map.columns[1].keep<550 && map.columns[1].start>550);
  // The other engines run from there too, by what the hint says.
  for (const drive of ["gamma","pancake"]) {
    const other = new Run(lab,{...lab.opens,drive}), count = kicksNeeded(other.params,other.frame.live.ideal);
    assert.equal(count,1);
    other.frame.live.kick();
    other.frame.live.run(40);
    assert.equal(other.frame.live.stalled,false);
  }
  assert.equal(kicksNeeded({...run.params,flame:420},live.ideal),0);
});

test("a brake stops the wheel and its work is friction", () => {
  for (const drive of drives) {
    const engine = live(drive);
    engine.settle();
    const { friction } = engine.path.budget, rpm = engine.path.meanRpm;
    engine.touch({braked:true});
    engine.run(.3);
    assert.ok(engine.path.budget.friction>1.5*friction);
    assert.ok(engine.frame().gas.rpm<rpm);
    engine.run(6);
    assert.ok(engine.stalled,drive);
    engine.touch({braked:false});
    engine.kick(200);
    engine.run(20);
    assert.ok(!engine.stalled);
    close(engine.path.budget.friction,friction,.05);
  }
});

test("heat and ice from a hand change the walls, within limits, and go again", () => {
  for (const drive of drives) {
    const engine = live(drive), [most,least] = limits[drive];
    engine.settle();
    const { hot, cold, meanRpm } = engine.path;
    engine.touch({hot:40,cold:-20});
    engine.run(4);
    assert.equal(engine.path.hot,hot+40);
    assert.equal(engine.path.cold,cold-20);
    assert.ok(engine.path.meanRpm>meanRpm);
    engine.touch({hot:1e5,cold:-1e5});
    engine.run(3);
    assert.equal(engine.path.hot,most+scatter);
    assert.equal(engine.path.cold,least-scatter);
    const { hotT, coldT, P } = engine.frame().gas;
    assert.ok([hotT,coldT,P].every(v => Number.isFinite(v) && v>0));
    engine.touch({hot:0,cold:0});
    engine.settle();
    close(engine.path.meanRpm,meanRpm,.03);
  }
  // No setting alone gets there.
  for (const [drive,hot,cold] of [["gamma","hot","cold"],["pancake","warm","cool"],["syringes","flame","shade"]]) {
    // The sliders of the glass go past that, the others do not.
    const glass = drive==="syringes";
    assert.equal(lab.params[hot].max<limits[drive][0]-scatter,!glass);
    assert.equal(lab.params[cold].min>limits[drive][1]+scatter,!glass);
  }
});

test("every engine bursts into pieces that end on the ground", () => {
  for (const drive of drives) {
    const engine = live(drive), frame = {...engine.frame(),depth:true}, draw = (seconds, side) => lab.pictures.stage({...frame,broken:seconds===undefined ? undefined : typeof side==="string" ? {[side]:seconds} : side});
    assert.doesNotMatch(draw(undefined),/shards/);
    for (const side of ["hot","cold"]) {
      for (const t of [0,.1,.5,9]) { assert.match(draw(t,side),/class="shards"/); assert.doesNotMatch(draw(t,side),/NaN|undefined/); }
      assert.equal(draw(8,side),draw(9,side));
    }
    assert.notEqual(draw(9,"hot"),draw(9,"cold"));
    // Both can be in pieces, the second later than the first.
    const both = draw(0,{hot:9,cold:.2});
    assert.equal(both.match(/class="shards"/g).length,2);
    assert.doesNotMatch(both,/NaN|undefined/);
  }
});

test("near standstill the energy balances, and an engine too slow to turn stands", () => {
  const off = b => b.work-b.friction-b.electric-b.coil-b.wheel;
  for (const drive of drives) {
    const { live:engine } = new Run(lab,{...lab.opens,drive}).frame;
    assert.equal(off(engine.path.budget),0);
    assert.equal(engine.path.budget.work,0);
    // While heat starts it, and while it rocks to rest.
    let most = 0, heat = 0;
    for (;engine.loose && heat<900;heat+=3) { engine.touch({hot:heat}); engine.run(1/60); if (engine.loose) { const b = engine.path.budget; most = Math.max(most,Math.abs(off(b))/Math.max(1e-9,Math.abs(b.friction)+Math.abs(b.wheel))); } }
    assert.ok(most<.03,`${drive} start ${most}`);
    const slow = live(drive,{push:60,load:90,friction:300});
    for (let i=0;i<600;++i) { slow.run(1/60); if (slow.loose) { const b = slow.path.budget; assert.ok(Math.abs(off(b))<.03*(b.friction+Math.abs(b.wheel))+1e-7,`${drive} rest ${JSON.stringify(b)}`); } }
    for (const push of [5,10]) {
      const run = new Run(lab,{drive,physics:"real",push});
      assert.ok(run.frame.live.standing);
      assert.equal(balance(lab,run.frame).switches[0][2],"stopped");
      assert.doesNotMatch(JSON.stringify(systemSummary(lab,run.frame))+JSON.stringify(balance(lab,run.frame))+JSON.stringify(systemMath(lab,run.frame,run.params,"pv")),/NaN|Infinity/);
      run.frame.live.run(2);
      assert.doesNotMatch(timeChart(run.frame.live.frame()),/NaN|Infinity/);
    }
  }
});

test("every engine opens at a speed that the eye can follow, and keeps it", () => {
  for (const [drive,low,high] of [["syringes",150,200],["pancake",80,110],["gamma",105,140]]) {
    const { live:engine } = new Run(lab,{...lab.opens,drive}).frame;
    engine.kick();
    engine.kick();
    engine.settle();
    assert.ok(!engine.stalled && engine.path.meanRpm>low && engine.path.meanRpm<high,`${drive} ${engine.path.meanRpm}`);
  }
});

test("a kick goes on from where the wheel stands", () => {
  const apart = (a,b) => Math.abs((a-b+540)%360-180);
  for (const drive of drives) {
    const { live:engine } = new Run(lab,{...lab.opens,drive,load:90,friction:300}).frame, deg = () => engine.path.at(engine.t).angle*180/Math.PI;
    const places = new Set();
    for (let i=0;i<4;++i) {
      engine.kick(60+20*i);
      engine.run(i===2 ? .13 : 30);
      if (i===2) engine.stop();
      assert.ok(engine.standing,drive);
      const at = deg(), before = engine.frame().gas, seconds = engine.seconds;
      places.add(Math.round(at));
      engine.kick(60);
      const after = engine.frame().gas;
      assert.ok(apart(deg(),at)<1e-6,`${drive} ${at} ${deg()}`);
      for (const key of ["P","v","hotT","coldT"]) close(after[key],before[key],1e-9);
      // It gets the speed of the kick, or that of the hand that turns it past the air.
      assert.ok(Math.abs(after.rpm-60)<1e-6 || Math.abs(after.rpm-120)<1e-6,drive);
      assert.ok(engine.seconds>=seconds-1e-9);
      engine.run(.01);
      assert.ok((deg()-at+360)%360>0 && (deg()-at+360)%360<9);
      engine.run(.5);
      const b = engine.path.budget;
      assert.ok(Math.abs(b.work-b.friction-b.electric-b.coil-b.wheel)<.03*(b.friction+Math.abs(b.wheel))+1e-7,`${drive} ${JSON.stringify(b)}`);
      engine.run(30);
    }
    assert.ok(places.size>1,drive);
  }
});

test("two quick kicks start the syringes from wherever they stand", () => {
  for (const degrees of [0,45,90,135,180,225,270,315,350]) {
    const { live:engine } = new Run(lab,lab.opens).frame, count = kicksNeeded(engine.params,engine.ideal,degrees*Math.PI/180);
    assert.ok(count>0 && count<3,`${degrees} ${count}`);
    engine.standAt(degrees*Math.PI/180);
    engine.kick();
    for (let i=1;i<count;++i) { engine.run(.2); engine.kick(); }
    // The wheel never jumps.
    let last = engine.path.at(engine.t).angle, most = 0;
    for (let i=0;i<100;++i) { engine.run(.005); const now = engine.path.at(engine.t).angle, by = Math.abs(now-last); most = Math.max(most,Math.min(by,2*Math.PI-by)); last = now; }
    assert.ok(most<.35,`${degrees} ${most}`);
    engine.run(20);
    assert.ok(!engine.stalled,String(degrees));
  }
});

test("a kick is an impulse, so a heavy wheel gains less from it", () => {
  const key = { gamma:"inertia", pancake:"disc", syringes:"lid" };
  for (const drive of drives) {
    const gain = value => { const e = live(drive,{push:0,[key[drive]]:value}); e.kick(); return e.frame().gas.rpm; }, usual = lab.params[key[drive]].value;
    close(gain(usual),60);
    for (const value of [lab.params[key[drive]].min,lab.params[key[drive]].max]) {
      close(gain(value)*value,60*usual);
      // While it turns too, and as the starting push.
      const e = live(drive,{push:120,[key[drive]]:value});
      close(e.frame().gas.rpm*value,120*usual);
      e.run(.3*e.path.seconds);
      const before = e.frame().gas.rpm;
      e.kick();
      close((e.frame().gas.rpm-before)*value,120*usual,1e-2);
    }
  }
  const needs = lid => { const run = new Run(lab,{...lab.opens,load:40,lid}); return kicksNeeded(run.params,run.frame.live.ideal); };
  assert.deepEqual([4,6,12].map(needs),[1,2,2]);
});

test("the brake says how much heat it has made", () => {
  for (const drive of drives) {
    const engine = live(drive);
    engine.settle();
    engine.run(.2);
    assert.equal(engine.padHeat,0);
    const stored = engine.engine.set.inertia*(engine.frame().gas.rpm*Math.PI/30)**2/2;
    engine.touch({braked:true});
    let power = 0, last = 0;
    for (let i=0;i<3000;++i) {
      const before = engine.padPower;
      engine.run(1/500);
      power += (before+engine.padPower)/2/500;
      assert.ok(engine.padHeat>=last-1e-12);
      last = engine.padHeat;
    }
    assert.ok(engine.standing && engine.padPower===0);
    // The power adds up to the heat, which is most of what the wheel had and the air still gave.
    close(power,engine.padHeat,.03);
    assert.ok(engine.padHeat>.4*stored,`${drive} ${engine.padHeat} ${stored}`);
    engine.touch({braked:false});
    const made = engine.padHeat;
    engine.kick(200);
    engine.run(1);
    assert.equal(engine.padHeat,made);
    engine.touch({braked:true});
    assert.equal(engine.padHeat,0);
  }
});

test("the torch and the dry ice draw at every moment and go away again", () => {
  const at = ([x,,z]) => [x,-z], spots = { torch:[10,0,5], ice:[40,0,30] };
  assert.equal(handTools(spots,at,{}),"");
  for (const level of [.01,.5,1]) for (let time=0;time<4;time+=.17) {
    const svg = handTools(spots,at,{heat:level,chill:level,hotShare:level,coldShare:level,time});
    for (const name of ["blowtorch","dry-ice","wall-glow","wall-frost"]) assert.ok(svg.includes(`class="${name}"`));
    assert.doesNotMatch(svg,/NaN|undefined|Infinity| r="-/);
  }
  for (const drive of drives) for (const camera of [undefined,cameraState(20,10,true,true)]) {
    let found;
    const frame = {...live(drive).frame(),depth:true,camera,report:(points,place) => { found = [points.torch,points.ice].map(place); }};
    lab.pictures.stage(frame);
    for (const [x,y] of found) assert.ok(x>0 && x<510 && y>0 && y<312,`${drive} ${x} ${y}`);
  }
});

test("time alone does not start an engine, and heat does without a kick", () => {
  for (const drive of drives) {
    const { live:engine } = new Run(lab,{...lab.opens,drive}).frame, rate = { gamma:200, pancake:120, syringes:150 }[drive], base = engine.engine.set.hot;
    engine.run(30);
    assert.ok(engine.standing && engine.idle && engine.seconds===0,`${drive} moved by itself`);
    close(engine.path.end,parked[drive]/90,1e-9);
    let heat = 0;
    while (engine.loose && base+heat<limits[drive][0]-scatter-5) { heat += rate/60; engine.touch({hot:heat}); engine.run(1/60); }
    assert.ok(!engine.loose,`${drive} did not start by ${base+heat} K`);
    // The flame goes back, and the engine keeps running at its own settings.
    for (;heat>1;heat*=.98) { engine.touch({hot:heat}); engine.run(.1); }
    engine.touch({hot:0});
    engine.run(20);
    assert.ok(!engine.loose && !engine.stalled,`${drive} did not keep running`);
    const list = engine.history;
    assert.ok(list.every((row,i) => row.every(Number.isFinite) && (!i || row[0]>=list[i-1][0]-1e-9)));
    assert.deepEqual(engine.marks.map(m => m[1]),engine.marks.map((_,i) => i+1));
  }
});

test("near standstill the wheel is followed in time as in angle, and it can swing back", () => {
  // The same start, once turn by turn and once in time.
  for (const drive of drives) {
    const { rig, set } = prepare(drive,{...walls[drive],lead:90,recovery:80,load:20}), a = atRest(rig,set,150), b = a.slice(), w = { angle:0, speed:150*Math.PI/30 };
    const outcome = revolve({rig,set},a,{});
    for (let i=0;i<4e4 && !w.round;++i) rock({rig,set},b,w,5e-4);
    assert.ok(outcome.stopped===null && w.round,drive);
    for (const i of [0,1,2,5]) close(b[i],a[i],.03);
  }
  const engine = live("syringes",{push:0});
  engine.kick(40);
  let back = 0;
  for (let i=0;i<300;++i) { engine.run(1/60); back = Math.min(back,engine.loose?.speed ?? 0); assert.doesNotMatch(lab.pictures.chart(engine.frame(),"pv"),/NaN|undefined/); }
  assert.ok(engine.standing && engine.idle);
  const { air } = (() => { const { y, angle } = engine.loose, q = geometry(engine.engine.rig,engine.engine.set.lead,angle); return { air:(y[0]-engine.engine.rig.outside)*(q.dHot+q.dCold) }; })();
  assert.ok(Math.abs(air)<=resistance(engine.engine.rig,engine.engine.set,0).friction*1.001);
  // Heat pushes the wheel from where it stands. It does not jump.
  const from = engine.loose.angle;
  engine.touch({hot:1});
  engine.run(1/60);
  assert.ok(Math.abs(engine.loose.angle-from)<.02);
});

test("the energy of a turn in which the engine stalls balances too", () => {
  for (const [drive,more] of [["syringes",{flame:400}],["pancake",{warm:305,load:60}],["gamma",{hot:500,load:80}]]) {
    const engine = live(drive,{push:60,...more}), { budget:b } = (() => { while (!engine.stalled && engine.number<200) engine.run(engine.path.seconds*1.0001); return engine.path; })();
    assert.ok(engine.stalled && !engine.loose,drive);
    assert.ok(Math.abs(b.work-b.friction-b.electric-b.coil-b.wheel)<1e-3*b.friction,`${drive} ${JSON.stringify(b)}`);
  }
});

test("new walls within a turn keep the work that the crankcase had", () => {
  const off = b => Math.abs(b.work-b.friction-b.electric-b.coil-b.wheel)/Math.max(b.heatIn,b.friction);
  for (const drive of drives) for (const at of [.3,1.2,2.6]) {
    const engine = live(drive,{push:200}), [hot,cold] = { gamma:["hot","cold"], pancake:["warm","cool"], syringes:["flame","shade"] }[drive];
    engine.seek(at);
    engine.set({...engine.params,[hot]:engine.params[hot]+20},[hot]);
    assert.ok(off(engine.path.budget)<2e-3,`${drive} ${at} ${off(engine.path.budget)}`);
    engine.seek(Math.min(3.1,at+.5));
    engine.touch({hot:60,cold:-10});
    assert.ok(off(engine.path.budget)<2e-3,`${drive} ${at} touched ${off(engine.path.budget)}`);
    // Back to before both, and on from there.
    engine.seek(.1);
    engine.set({...engine.params,[cold]:engine.params[cold]-5},[cold]);
    assert.ok(off(engine.path.budget)<2e-3,`${drive} ${at} back`);
  }
});

test("the torque plot counts what hands do", () => {
  const { live:engine } = new Run(lab,{...lab.opens,drive:"pancake"}).frame;
  engine.kick(100);
  engine.settle();
  const table = () => liveTable("torque",{...engine.frame(),params:engine.params}).rows, usual = table();
  engine.touch({braked:true});
  const held = table(), { rig, set } = engine.engine;
  held.forEach(([rpm,,friction]) => close(friction,resistance(rig,set,rpm*Math.PI/30).friction,.02));
  assert.ok(held[3][2]>5*usual[3][2]);
  assert.match(torqueChart({...engine.frame(),params:engine.params}),/No balance/);
  engine.touch({braked:false,hot:40});
  assert.ok(table()[5][1]>usual[5][1]);
});

test("the energy of a turn balances through kicks and other wheels, and its past stays", () => {
  for (const drive of drives) {
    const inertia = { gamma:["inertia",.16], pancake:["disc",8], syringes:["lid",12] }[drive];
    const balanced = (engine,what) => { const b = engine.path.budget; assert.ok(Math.abs(b.work-b.friction-b.electric-b.coil-b.wheel)<2e-3*Math.max(b.heatIn,b.friction),`${drive} ${what} ${JSON.stringify(b)}`); };
    for (const part of [0,.4]) {
      const engine = live(drive);
      balanced(engine,"start");
      if (part) engine.run(part*engine.path.seconds);
      engine.kick(60);
      balanced(engine,`kick at ${part}`);
      const before = engine.history.map(row => row.slice(0,2)), speed = engine.frame().gas.rpm;
      engine.set({...engine.params,[inertia[0]]:inertia[1]},[inertia[0]]);
      balanced(engine,`wheel at ${part}`);
      close(engine.frame().gas.rpm,speed,1e-6);
      engine.history.forEach((row,i) => { close(row[0],before[i][0],1e-6); close(row[1],before[i][1],1e-6); });
    }
  }
});

test("a kick or a wheel that is undone by moving back leaves no energy behind", () => {
  const key = { gamma:"inertia", pancake:"disc", syringes:"lid" };
  const acts = drive => ({ kick:e => e.kick(60), stop:e => e.stop(), wheel:e => e.set({...e.params,[key[drive]]:lab.params[key[drive]].max},[key[drive]]) });
  for (const drive of drives) for (const first of ["kick","wheel"]) for (const second of ["load","kick","wheel","stop"]) for (const back of [0,.4,1.2]) {
    const e = live(drive,{push:120}), what = `${drive} ${first}, back to ${back}, ${second}`;
    e.seek(.2);
    acts(drive).kick(e);
    e.seek(1.2);
    acts(drive)[first](e);
    e.seek(back);
    if (second==="load") e.set({...e.params,load:30},["load"]);
    else acts(drive)[second](e);
    const b = e.path.budget;
    assert.ok(Math.abs(b.work-b.friction-b.electric-b.coil-b.wheel)<=2e-3*Math.max(b.heatIn,b.friction,Math.abs(b.wheel)),`${what} ${JSON.stringify(b)}`);
  }
});

test("another wheel near standstill brings its own energy, which is not the air's", () => {
  const off = b => b.work-b.friction-b.electric-b.coil-b.wheel;
  for (const drive of drives) {
    const { live:engine } = new Run(lab,{...lab.opens,drive}).frame, key = { gamma:"inertia", pancake:"disc", syringes:"lid" }[drive];
    let tried = 0;
    for (let heat=0;engine.loose && heat<900;heat+=3) {
      engine.touch({hot:heat});
      engine.run(1/60);
      if (!engine.loose?.speed || tried>3) continue;
      const before = off(engine.path.budget), wheel = engine.path.budget.wheel, rpm = engine.path.meanRpm, was = engine.params[key];
      engine.set({...engine.params,[key]:was===lab.params[key].max ? lab.params[key].min : lab.params[key].max},[key]);
      assert.ok(Math.abs(off(engine.path.budget)-before)<1e-12 && Math.abs(engine.path.budget.wheel-wheel)<1e-12,drive);
      close(engine.path.meanRpm,rpm);
      ++tried;
    }
    assert.ok(tried>0,drive);
  }
});

test("all of the time passes at any speed, in one piece or in many", () => {
  const fast = () => { const engine = live("gamma",{hot:1500,cold:250,hotFilm:300,coldFilm:300,friction:20,load:0,regeneration:100}); engine.settle(); return engine; };
  const one = fast(), many = fast(), start = one.seconds;
  assert.ok(one.path.meanRpm>8000);
  one.run(1.6);
  for (let i=0;i<100;++i) many.run(.016);
  close(one.seconds-start,1.6,1e-6);
  close(many.seconds-start,1.6,1e-6);
  assert.equal(one.number,many.number);
  close(one.path.meanRpm,many.path.meanRpm,1e-8);
  // A change still counts when the turns have been repeating.
  one.run(20);
  const before = one.path.meanRpm;
  one.set({...one.params,friction:300},["friction"]);
  one.run(3);
  assert.ok(one.path.meanRpm<.9*before);
});

test("an engine at rest has a time plot, and one that will stop has not stopped yet", () => {
  for (const drive of drives) {
    const still = live(drive,{push:0});
    for (const span of ["turns","recent","all"]) assert.doesNotMatch(timeChart({...still.frame(),span,pointer:200,shown:Object.keys(traces)}),/NaN|undefined|Infinity/);
  }
  const run = new Run(lab,{drive:"syringes",physics:"real",flame:400,push:60}), speed = () => balance(lab,run.frame).switches[0][2];
  assert.ok(run.frame.path.stopped);
  assert.match(speed(),/^\d+\.?\d* rpm$/);
  assert.doesNotMatch(JSON.stringify(systemSummary(lab,run.frame)),/has stopped/);
  run.seek(4);
  assert.equal(speed(),"stopped");
  assert.match(JSON.stringify(systemSummary(lab,run.frame)),/has stopped/);
});

test("the turns keep their count as the time goes on through a change", () => {
  const engine = live("pancake");
  engine.run(4);
  const before = engine.seconds;
  engine.set({...engine.params,load:60},["load"]);
  close(engine.seconds,before,1e-2);
  engine.run(4);
  engine.stop();
  engine.kick();
  engine.run(1);
  assert.deepEqual(engine.marks.map(m => m[1]),engine.marks.map((_,i) => i+1));
  assert.equal(engine.marks.at(-1)[1],engine.number);
  assert.ok(engine.marks.every(([s],i,all) => !i || s>=all[i-1][0]));
  assert.match(timeChart(engine.frame()),/class="turn-axis"/);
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
  // The curves go with time, and the marker stays.
  const chart = stood => lab.pictures.chart({...engine.frame(),stood},"pv");
  assert.match(chart(0),/class="fading" opacity="1"/);
  assert.match(chart(9),/class="fading" opacity="0"/);
  for (const svg of [chart(0),chart(9)]) assert.match(svg.split("</g>").at(-1),/process-marker/);
  assert.doesNotMatch(chart(undefined),/fading/);
});

// What a point of the map stands for, as settings of the lab.
const spotOf = (p, map, value, level) => ({ [mapKeyOf(p,map.across)]:value, [mapKeyOf(p,map.up)]:level });
test("the map agrees with running the engine at its settings", () => {
  const names = Object.keys(mapAxes), pairs = [["load","hotT"],["lead","hotT"],["coldT","load"],["friction","lead"],["regeneration","friction"],["hotT","coldT"],["load","hotFilm"]];
  drives.forEach((drive,k) => pairs.forEach(([right,up],i) => {
    if ((i+k)%2 && i) return;
    const p = settings(drive), plan = mapPlan(p,right,up), map = Object.assign(new RunningMap(p,plan.across,[plan.values[3],plan.values[9]],plan.levels,plan.up),{ turned:plan.turned }), what = `${drive} ${right} ${up}`;
    assert.equal(plan.turned,up==="lead");
    assert.doesNotMatch(mapChart({map,params:p}),/NaN|undefined/);
    map.work(1e5);
    assert.ok(map.done);
    assert.doesNotMatch(mapChart({map,params:p}),/NaN|undefined|Infinity/,what);
    const { levels, sense } = map, [lo,hi] = [levels[0],levels.at(-1)], near = .025*(hi-lo);
    for (const column of map.columns) {
      assert.ok(sense*column.start>=sense*column.keep,what);
      for (const [level,runs] of [[column.start+sense*near,true],[column.start-sense*near,false]]) {
        if (!(level>lo && level<hi)) continue;
        const spot = spotOf(p,map,column.value,level), e = live(drive,spot);
        e.settle();
        assert.equal(!e.stalled,runs,`${what} ${JSON.stringify(spot)}`);
      }
    }
  }));
  for (const right of names) for (const up of names) if (right!==up) {
    const p = settings("gamma"), plan = mapPlan(p,right,up), map = Object.assign(new RunningMap(p,plan.across,plan.values,plan.levels,plan.up),{ turned:plan.turned });
    map.columns = map.values.map((value,i) => ({ value, speeds:map.levels.map((_,j) => 10*(i+j)), start:map.levels[6], keep:map.levels[map.sense>0 ? 4 : 8] }));
    assert.doesNotMatch(mapChart({map,params:p}),/NaN|undefined|Infinity/,right+up);
    const found = settingsAt(map,(82+418)/2,(48+254)/2), middle = name => { const [a,b] = mapAxes[name][3](p); return (a+b)/2; };
    close(found.right,middle(right));
    close(found.upward,middle(up));
    assert.equal(settingsAt(map,20,100),null);
    assert.equal(liveTable("map",{ live:{}, path:{}, params:p, map }).rows.length,13*15);
  }
});

test("with the sides swapped a kick goes the same way round, and the engine then turns the other", () => {
  for (const drive of drives) {
    const p = settings(drive,{push:0}), [hot,cold] = {gamma:["hot","cold"],pancake:["warm","cool"],syringes:["flame","shade"]}[drive], e = live(drive,{push:0,[hot]:p[cold],[cold]:p[hot]});
    assert.ok(e.path.swapped ?? e.engine.swapped);
    e.kick();
    // Backwards for the model, which counts its angle in the direction in which it runs.
    assert.ok(e.loose.speed<0,drive);
    for (let i=0;i<120;++i) e.run(.1);
    assert.ok(!e.loose && e.path.meanRpm>40,`${drive} ${e.path.meanRpm}`);
    const b = e.path.budget;
    close(b.work,b.friction+b.electric+b.coil+b.wheel,1e-6*Math.abs(b.work)+1e-12);
    assert.ok(b.heatIn>b.electric && b.electric>0);
    // Another kick goes against it.
    const before = e.path.at(e.t).rpm;
    e.kick();
    assert.ok(Math.abs(e.loose.speed)*60/(2*Math.PI)<before);
    // A running engine whose sides trade places slows down, stops and goes back.
    const r = live(drive,{});
    r.settle();
    r.set({...r.params,[hot]:p[cold],[cold]:p[hot]},[hot,cold]);
    assert.ok(r.loose.speed<0);
    let turned = false;
    for (let i=0;i<300 && !turned;++i) { r.run(.1); turned = !r.loose || r.loose.speed>0; }
    assert.ok(turned,drive);
  }
});

test("the same machine backwards: the space at the power piston is the hot one", () => {
  for (const drive of ["gamma","pancake"]) {
    const rig = rigs[drive];
    for (const lead of [60,90,120]) for (let i=0;i<24;++i) {
      const a = i*Math.PI/12, one = geometry(rig,lead,-a), two = geometry({...rig,near:true},lead,a), h = 1e-6, next = geometry({...rig,near:true},lead,a+h), last = geometry({...rig,near:true},lead,a-h);
      for (const [x,y] of [[one.hot,two.cold],[one.cold,two.hot],[one.hotArea,two.coldArea],[one.coldArea,two.hotArea],[one.power,two.power],[one.displacer,two.displacer]]) assert.ok(Math.abs(x-y)<=1e-12*Math.abs(x)+1e-18);
      assert.ok(Math.abs((next.hot-last.hot)/(2*h)-two.dHot)<1e-6*rig.swept && Math.abs((next.cold-last.cold)/(2*h)-two.dCold)<1e-6*rig.swept);
    }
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
