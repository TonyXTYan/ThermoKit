import test from "node:test";
import assert from "node:assert/strict";
import { Challenge, steadyEfficiency, stars, given, roundTime } from "../labs/challenge.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { syringeStage } from "../labs/syringes.js";
import { explain } from "../labs/help.js";
import { balance, systemSummary } from "../labs/system-ui.js";

const lab = labs.find(d => d.name==="stirling");
const running = more => { const run = new Run(lab,{...lab.opens,...more}), { live } = run.frame; live.kick(150); live.kick(100); live.settle(); return { run, live }; };

test("only a steady engine scores, and the stars are within reach", () => {
  const best = { syringes:{flame:980,shade:215,load:30,lead:110}, pancake:{warm:400,cool:265,load:30}, gamma:{hot:1500,cold:250,load:30,lead:75} };
  for (const drive of Object.keys(stars)) {
    const { live } = running({drive});
    const first = steadyEfficiency(live.recent);
    assert.ok(first>0 && 100*first<stars[drive][0],`${drive} ${first}`);
    assert.ok(100*steadyEfficiency(running({drive,...best[drive]}).live.recent)>=stars[drive][2],drive);
    assert.ok(given.every(key => lab.params[key]));
  }
  // A hot engine whose burner goes out runs on for free for a while.
  const { live } = running({});
  live.set({...live.params,flame:420},["flame"]);
  let most = 0;
  for (let i=0;i<60;++i) { live.run(.1); most = Math.max(most,steadyEfficiency(live.recent) ?? 0); }
  assert.ok(most<.06,String(most));
});

test("a round ends with the time, and a broken engine scores nothing", () => {
  const { live } = running({}), game = new Challenge("syringes",0);
  game.update(1000,live.recent,false);
  assert.ok(game.best>0 && !game.over && game.left===roundTime-1);
  game.update(roundTime*1000+1,live.recent,false);
  assert.equal(game.over,"time");
  assert.match(game.words,/next star/);
  const broken = new Challenge("syringes",0);
  broken.update(1000,live.recent,false);
  broken.update(2000,live.recent,true);
  assert.equal(broken.score,0);
  assert.match(broken.words,/broke/);
});

test("the other syringe hot gives the same engine, and a swap under way keeps the wheel", () => {
  const a = running({}).live, b = running({flame:305,shade:550}).live;
  assert.ok(Math.abs(a.path.meanRpm/b.path.meanRpm-1)<1e-5);
  const angle = a.path.at(a.t).angle, rpm = a.frame().gas.rpm;
  a.set({...a.params,flame:305,shade:550},["flame","shade"]);
  const now = a.frame().gas;
  assert.ok(a.path.swapped && Math.abs(Math.cos(now.angle)-Math.cos(angle))<1e-9 && Math.abs(now.rpm-rpm)<.01*rpm+1);
  // It slows down, turns round or stops, and nothing breaks on the way.
  for (let i=0;i<200;++i) { a.run(.05); const { gas } = a.frame(); assert.ok(gas.P>10 && gas.P<1000 && gas.hotT<2000 && gas.coldT>50); }
  for (const [flame,shade] of [[400,400],[1100,150],[150,1100],[150,150],[290,310]]) for (const physics of ["ideal","real"]) {
    const run = new Run(lab,{...lab.opens,physics,flame,shade});
    run.frame.live?.kick();
    run.frame.live?.run(.3);
    for (const camera of [undefined,{yaw:-25,pitch:20}]) assert.doesNotMatch(syringeStage({...run.frame,camera}),/NaN|undefined|Infinity/,`${flame} ${shade} ${physics}`);
  }
});

test("every reading says what it is", () => {
  const { run } = running({}), rows = balance(lab,run.frame), each = systemSummary(lab,run.frame);
  for (const [key] of [...rows.switches,...rows.rows]) assert.ok(explain("turn:"+key,run.params).length>40,key);
  for (const [key] of each.rows) assert.ok(explain("power:"+key,run.params).length>40,key);
  const order = rows.rows.map(([key]) => key);
  assert.equal(order.indexOf("electric"),order.indexOf("work")+1);
});

test("a swap within a turn records what has been, and time only goes on", () => {
  for (const at of [.4,1.2,3.1]) {
    const { live } = new Run(lab,{...lab.opens,push:200}).frame;
    live.seek(at);
    const now = live.seconds;
    live.set({...live.params,shade:600},["shade"]);
    for (let i=0;i<30;++i) {
      const { history } = live;
      assert.ok(history.every(([s],k) => !k || s>=history[k-1][0]-1e-12),`${at} ${i}`);
      if (!i) assert.ok(Math.abs(history.at(-1)[0]-now)<1e-3*now+1e-4,`${history.at(-1)[0]} ${now}`);
      live.run(.02);
    }
  }
});
