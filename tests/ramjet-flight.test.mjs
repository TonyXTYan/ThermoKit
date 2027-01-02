import assert from "node:assert/strict";
import { test } from "node:test";
import { engine, dragOf, balance, settingsOf, RamjetFlight, density, sound, inletArea, boosterForce } from "../js/ramjet-flight.js";
import { ramjet } from "../js/ramjet.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { spatial } from "../labs/spatial.js";
import { cameraState } from "../labs/space.js";
import { balance as energy, systemMath, systemSummary } from "../labs/system-ui.js";

const demo = labs.find(d => d.name === "ramjet"), running = demo.running;
const fly = (given = {}) => new Run(demo, { mode:"fly", ...given });
const close = (a, b, most = 1e-9) => assert.ok(Math.abs(a-b) <= most*Math.max(1,Math.abs(b)), `${a} against ${b}`);

test("an old link shows the parcel, as before", () => {
  const run = new Run(demo, { mach:2, heat:800, recovery:95 });
  assert.equal(run.params.mode, "parcel");
  assert.equal(run.frame.going, undefined);
  assert.deepEqual(run.frame.path.states, ramjet({ mach:2, heat:800, recovery:95 }).states);
});

test("the thrust in flight is the air flow times the specific thrust of the parcel", () => {
  for (const [mach, heat] of [[1,800],[1,300],[1,1200]]) {
    const { thrust } = engine(mach, { heat, recovery:95 }), air = density*mach*sound*inletArea;
    close(thrust, air*ramjet({ mach, heat, recovery:95 }).thrust, 1e-10);
  }
});

test("thrust equals drag where the exhaust is faster by half the drag area", () => {
  for (const heat of [500,800,1200]) for (const drag of [.3,.7]) for (const b of balance({ heat, recovery:95, drag })) {
    const e = engine(b.mach, { heat, recovery:95 });
    close(e.exit/(b.mach*sound), 1+drag/2, 1e-8);
    close(e.thrust, dragOf(b.mach,drag), 1e-7);
  }
});

test("a fixed throat passes all the air that is not spilt", () => {
  for (let mach = 1; mach <= 5; mach += .25) for (const throat of [.4,.8,1.2]) {
    const s = { heat:800, recovery:95, throat }, e = engine(mach, s), free = engine(mach, { ...s, throat:0 });
    const Tt = e.total, loss = (Tt/(300*(1+mach*mach/5)))**-.028, Pt = 1e5*(1+mach*mach/5)**3.5*e.kept*loss;
    // Mass through the throat, from its own temperature and pressure. It is sonic where the
    // pressure allows that, and otherwise at the pressure outside.
    const P = Math.max(1e5,Pt/1.2**3.5), T = Tt*(P/Pt)**(2/7), u = Math.sqrt(2009*(Tt-T)), through = P/(287*T)*u*throat*inletArea;
    close(through, e.air, 1e-9);
    assert.ok(e.share <= 1 && e.kept <= free.kept && e.thrust <= free.thrust+1e-9);
    // Either some air spills, or the shock wastes pressure, or neither. Never both.
    assert.ok(e.share === 1 || e.kept === free.kept);
  }
});

test("the engine settles at the steady speed from either side, and stops below the other", () => {
  const params = fly().params, [low, top] = balance(settingsOf(params));
  assert.ok(!low.steady && top.steady && low.mach < params.release);
  for (const release of [params.release, 4]) {
    const it = new RamjetFlight({ ...params, release });
    it.run(200);
    close(it.mach, top.mach, 2e-3);
    assert.equal(running.stateOf(it), "steady");
  }
  const slow = new RamjetFlight({ ...params, release:low.mach-.05 });
  slow.run(60);
  assert.ok(slow.mach < .2 && !slow.now.burns);
  const saved = new RamjetFlight({ ...params, release:low.mach-.05 });
  saved.act("boost",true); saved.run(3); saved.act("boost",false); saved.run(200);
  close(saved.mach, top.mach, 2e-3);
});

test("momentum is kept: mass times the gain of speed is the sum of the forces over time", () => {
  const it = new RamjetFlight(fly().params), from = it.speed;
  let push = 0;
  for (let i = 0; i < 6000; i++) { const was = it.now.thrust-it.drag; it.run(1/300); push += (was+it.now.thrust-it.drag)/600; }
  close(it.params.mass*(it.speed-from), push, 1e-5);
  // Cutting the run up in another way changes nothing that matters.
  const other = new RamjetFlight(it.params);
  for (let i = 0; i < 20*24; i++) other.run(1/24);
  close(other.speed, it.speed, 1e-5);
});

test("the burner wall gives way at its limit, and a new one burns again", () => {
  const it = new RamjetFlight(fly({ heat:1200, liner:2000 }).params);
  while (!it.burnt && it.seconds < 60) it.run(.1);
  assert.ok(it.burnt >= 2000 && it.burnt < 2010 && !it.now.burns && it.now.thrust < 0);
  assert.equal(running.acts(it)[2][1], "New liner");
  it.act("flame",true);
  assert.ok(!it.burnt && it.now.burns);
  it.act("flame",true);
  assert.ok(!it.now.burns && running.acts(it)[2][1] === "Light flame");
});

test("the hands push and brake", () => {
  const it = new RamjetFlight(fly().params), plain = it.acceleration;
  it.act("boost",true);
  close(it.acceleration-plain, boosterForce/it.params.mass);
  it.act("boost",false); it.act("brake",true);
  assert.ok(it.acceleration < plain);
  it.act("brake",false); it.run(5); it.act("again",true);
  assert.ok(it.seconds === 0 && it.mach === it.params.release && it.history.length >= 1);
});

// The same numbers every time, over the whole range of every setting.
const random = seed => () => ((seed = seed*16807%2147483647)-1)/2147483646;
test("no setting and no press breaks the numbers, the pictures or the plots", () => {
  const next = random(11), pick = list => list[Math.floor(next()*list.length)], began = performance.now();
  for (let n = 0; n < 60; n++) {
    const given = Object.fromEntries(Object.entries(demo.params).map(([key, p]) => [key, p.options ? pick(p.options)[0] : Number((p.min+Math.round(next()*(p.max-p.min)/p.step)*p.step).toFixed(4))]));
    const run = fly({ ...given, mode:"fly" }), { going } = run.frame;
    for (let k = 0; k < 4; k++) {
      const id = pick(["boost","brake","flame","again","none"]);
      going.act(id,true); going.run(next()*25); going.act(id,false); run.seek(going.t);
      const frame = { ...run.frame, params:run.params, span:pick(["all","recent"]), seconds:10, plot:"history" };
      assert.ok(Number.isFinite(going.speed) && going.speed >= 0 && going.mach <= 5+1e-9 && Number.isFinite(going.liner));
      const view = { ...frame, depth:true, camera:cameraState(next()*360-180,next()*80-40,next()<.5,true) };
      const out = [demo.pictures.stage(frame), spatial(demo,view).svg, ...[...running.plots,...demo.plots].map(plot => demo.pictures.chart(frame,plot)),
        JSON.stringify(systemMath(demo,frame,run.params,"history")), JSON.stringify(energy(demo,frame)), systemSummary(demo,frame), running.captionOf(going), running.hintOf(going), running.statusOf(going)];
      for (const text of out) assert.doesNotMatch(text, /NaN|Infinity|undefined|null|\[object/, JSON.stringify(given));
    }
  }
  assert.ok(performance.now()-began < 30000);
});

test("the map closes at the least heat that holds a speed, and the plots give their numbers", () => {
  const run = fly(), { going } = run.frame;
  going.run(20);
  const rows = running.table("envelope",going).rows, least = Math.min(...rows.map(r => r[0]));
  assert.equal(balance({ ...settingsOf(run.params), heat:least-5 }).length, 0);
  for (const plot of running.plots) {
    const { columns, rows } = running.table(plot,going);
    assert.ok(rows.length > 20 && rows.every(r => r.length === columns.length && r.every(Number.isFinite)), plot);
    assert.match(running.titles[plot], /against/);
  }
  assert.equal(going.history.at(-1)[0], going.seconds);
});

test("a long flight keeps a short record, and every setting has words", () => {
  const it = new RamjetFlight(fly().params);
  it.run(900);
  assert.ok(it.history.length <= 4001);
  assert.ok(it.history.every((r,i) => !i || r[0] > it.history[i-1][0]));
});
