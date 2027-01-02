import test from "node:test";
import assert from "node:assert/strict";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { bulbPower, brightness, powerText, bulbLight, glareReach, glareImage, glareSvg, rated } from "../labs/bulb.js";
import { packed, brightLayer } from "../labs/bright.js";
import { MapThread } from "../labs/map-thread.js";
import { RunningMap, bulbLimit, bulbMelts } from "../js/live-engine.js";
import { Records } from "../labs/achievements.js";

const lab = labs.find(d => d.name==="stirling");
const engine = more => new Run(lab,{...lab.opens,...more}).frame;

test("the bulb gets what the generator gives, and nothing without a load", () => {
  for (const drive of ["syringes","pancake","gamma"]) {
    const { live } = engine({ drive, push:150, load:20 });
    for (let i=0;i<40;++i) live.run(.1);
    const powers = Array.from({length:200},(_,i) => bulbPower(live,live.path.at(i/50).rpm)), mean = powers.reduce((a,b) => a+b)/200;
    assert.ok(Math.abs(mean/live.power-1)<.03,`${drive} ${mean} ${live.power}`);
    const open = engine({ drive, push:150, load:0 }).live;
    open.run(3);
    assert.equal(bulbPower(open,500),0);
    assert.equal(open.power,0);
    assert.equal(brightness(drive,rated[drive]),1);
  }
  // The light thins out as 1/ρ², so a hundred times the power reaches ten times as far.
  assert.ok(Math.abs(glareReach(10,brightness("gamma",800))/glareReach(10,1)-10)<1e-9);
  assert.match(glareImage(false),/^radial-gradient\(circle closest-side,#ffffff[0-9a-f]{2} [\d.]+%,.*00 100.00%\)$/);
  assert.equal(glareSvg([0,0],10,0,false),"");
  assert.equal(bulbLight([0,0],10,0,false),"");
  assert.deepEqual([.0042,.058,8.03].map(powerText),["4.2 mW","58 mW","8.0 W"]);
});

const best = { friction:20, regeneration:100, hotFilm:300, coldFilm:300, push:300 };
const ends = { syringes:{ flame:970, shade:220, load:12, lead:100 }, pancake:{ warm:400, cool:265, load:10, lead:60 }, gamma:{ hot:1500, cold:250, load:10 } };
const heat = (drive,more) => { const { live } = engine({ drive, ...best, ...ends[drive], ...more }); for (let i=0;i<80 && !live.bulb.melted;++i) live.run(.5); return live; };

test("only an engine with nearly everything at its best melts the bulb", () => {
  for (const drive of Object.keys(ends)) {
    const live = heat(drive), rpm = live.path.meanRpm;
    assert.equal(live.bulb.melted,bulbLimit,drive);
    live.run(4);
    // Its circuit is open then, so the wheel goes faster, and a new bulb loads it again.
    assert.equal(live.power,0);
    assert.ok(live.path.meanRpm>1.05*rpm,drive);
    const had = live.bulb.rpm;
    live.newBulb();
    live.run(.001);
    assert.ok(Math.abs(live.path.at(live.t).rpm/had-1)<.03,`${drive} ${live.path.at(live.t).rpm} ${had}`);
    // The same settings melt this one too, but not at once.
    for (let i=0;i<4;++i) live.run(1);
    assert.equal(live.bulb.melted,0);
    assert.ok(live.power>.5*bulbMelts[drive],drive);
    for (const less of [{ regeneration:80 },{ hotFilm:150, coldFilm:150 },{ load:35 }]) assert.equal(heat(drive,less).bulb.melted,0,`${drive} ${JSON.stringify(less)}`);
  }
  const has = new Records(), s = { drive:"gamma", rpm:9, broken:[], efficiency:0, power:0, hot:900, cold:300 };
  assert.ok(!has.update(s,1).some(({id}) => id==="bulb"));
  assert.ok(has.update({...s,melted:true},1).some(({id}) => id==="bulb"));
});

test("the HDR layer is asked for only where there is room, and says why not", () => {
  const svg = { parentElement:{} }, said = [], see = matches => () => ({ matches });
  brightLayer(svg,s => said.push(s),{ gpu:null, media:see(true) }).show([{}]);
  brightLayer(svg,s => said.push(s),{ gpu:{}, media:see(false) }).show([]);
  brightLayer(svg,s => said.push(s),{ gpu:{ requestAdapter:async () => null }, media:see(true) });
  assert.deepEqual(said,["gpu","screen",null]);
  const numbers = packed([{ x:1, y:2, r:3, power:2, colour:[1,.5,.25] }],[10,20,100,50],[200,100]);
  assert.deepEqual([...numbers.slice(0,12)],[10,20,.5,.5,1,2,3,2,1,.5,.25,1]);
  assert.equal(numbers.length,36);
});

test("the map is the same from a thread and without one", async () => {
  const job = [{...lab.opens},"load",[20,60],[400,500,600]], alone = new RunningMap(...job);
  while (!alone.done) alone.work(50);
  const sliced = await new Promise(done => { const it = new MapThread("",() => { if (map.done) done(map); }), map = it.start(job[0],{ across:job[1], values:job[2], levels:job[3], up:"hotT" }); });
  assert.deepEqual(sliced.columns,alone.columns);
  // A page that may not start a thread goes on without it.
  let asked = 0;
  class Broken { postMessage() { ++asked; setTimeout(() => this.onerror()); } terminate() {} }
  const after = await new Promise(done => { const it = new MapThread("code",() => { if (map.done) done(map); },{ Thread:Broken, count:1 }), map = it.start(job[0],{ across:job[1], values:job[2], levels:job[3], up:"hotT" }); });
  assert.equal(asked,1);
  assert.deepEqual(after.columns,alone.columns);
  // Several share the columns, and these end up in order.
  class Real { postMessage({ id, job }) { const part = new RunningMap(...job); setTimeout(() => { while (!part.done) part.work(50); this.onmessage({ data:{ id, columns:part.columns } }); },job[2][0]===20 ? 30 : 0); } terminate() {} }
  const shared = await new Promise(done => { const it = new MapThread("code",() => { if (map.done) done(map); },{ Thread:Real, count:2 }), map = it.start(job[0],{ across:job[1], values:job[2], levels:job[3], up:"hotT" }); });
  assert.deepEqual(shared.columns,alone.columns);
});

test("steady speed gives the bulb its time, and stops before it melts", () => {
  const { live } = engine({ drive:"pancake", ...best, ...ends.pancake });
  live.settle();
  assert.ok(!live.bulb.melted && live.bulb.T>.85*bulbLimit,`${live.bulb.T}`);
  for (let i=0;i<20 && !live.bulb.melted;++i) live.run(.5);
  assert.equal(live.bulb.melted,bulbLimit);
  // With less power it is as warm as it gets.
  const calm = engine({ drive:"pancake", push:150 }).live;
  calm.settle();
  assert.ok(Math.abs(calm.bulb.T-(293+(bulbLimit-293)*calm.power/bulbMelts.pancake))<3);
});

test("another wheel at the very end of a turn keeps the speed too", () => {
  for (const t of [2,4]) {
    const { live } = engine({ drive:"pancake", push:150 });
    live.run(3);
    live.seek(t);
    const { rpm } = live.path.at(t);
    live.set({...live.params,disc:8},["disc"]);
    live.run(1e-4);
    assert.ok(Math.abs(live.path.at(live.t).rpm/rpm-1)<.01,`${t} ${rpm} ${live.path.at(live.t).rpm}`);
  }
});
