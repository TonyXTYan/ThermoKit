import test from "node:test";
import assert from "node:assert/strict";
import { Records, feats } from "../labs/achievements.js";
import { steadyEfficiency } from "../labs/challenge.js";
import { padGrip, padLimit, scatter } from "../js/live-engine.js";
import { padColour, padPieces } from "../labs/running-gear.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const lab = labs.find(d => d.name==="stirling"), P = lab.params;
const still = { drive:"syringes", swapped:false, rpm:0, mean:0, steady:false, efficiency:null, power:0, flicked:false, braked:false, hot:550, cold:305, edge:false, cracked:false, broken:[], stars:0 };
const names = list => list.map(({id}) => id);

test("each feat comes once, and the store gives them back", () => {
  const records = new Records();
  assert.deepEqual(names(records.update(still,.1)),[]);
  const runs = { ...still, rpm:180, mean:178, steady:true, efficiency:.04, power:.007, flicked:true };
  assert.deepEqual(names(records.update(runs,.1)),["runs"]);
  assert.deepEqual(names(records.update(runs,.1)),[]);
  assert.deepEqual(names(records.update({...runs,flicked:false},.1)),["heat"]);
  assert.deepEqual(names(records.update({...runs,broken:["hot","cold"]},.1)),["hot","cold","both"]);
  for (let i=0;i<49;++i) assert.deepEqual(names(records.update({...runs,braked:true},.1)),[]);
  assert.deepEqual(names(records.update({...runs,braked:true},.2)),["tug"]);
  records.update({...runs,drive:"pancake"},.1);
  assert.ok(names(records.update({...runs,drive:"gamma",rpm:4000},.1)).includes("fast") && records.done.set);
  const again = new Records(records.text);
  assert.deepEqual(JSON.parse(again.text),JSON.parse(records.text));
  assert.match(again.rows[0][1],/4000 rpm · Gamma crank/);
});

test("nonsense in the store is left out", () => {
  for (const text of ["","{","null","[1]",'{"best":{"rpm":{"value":"<b>","drive":"gamma"},"power":{"value":5,"drive":"<i>"}},"done":{"runs":1,"evil":true},"ran":[]}']) {
    const records = new Records(text);
    assert.equal(records.count,0);
    assert.doesNotMatch(records.text+JSON.stringify(records.rows),/<|evil/);
  }
});

test("every feat has a name and a way, and the hard ones can be done", () => {
  assert.equal(new Set(names(feats)).size,feats.length);
  assert.ok(feats.every(({name,how}) => name && how.length>10));
  const steady = (more,kick=200) => { const { live } = new Run(lab,{...lab.opens,...more}).frame; if (kick) { live.kick(kick); live.settle(); } assert.ok(!live.stalled && steadyEfficiency(live.recent)>0,JSON.stringify(more)); return live; };
  steady({drive:"pancake",warm:330});
  steady({flame:305,shade:550});
  steady({flame:295,shade:215,load:10,friction:20,regeneration:100,hotFilm:300,coldFilm:300});
  assert.ok(steady({drive:"pancake",warm:330,load:85}).path.meanRpm<60);
});

test("the pad warms, fades and cracks under a fast wheel only, and a new one grips again", () => {
  assert.equal(padGrip(300),1);
  assert.ok(padGrip(700)<1 && padGrip(1000)<=.351);
  const fast = { syringes:{flame:970,shade:220,lid:12}, pancake:{warm:P.warm.max,cool:P.cool.min,disc:8}, gamma:{hot:1500,cold:250,inertia:.2} };
  for (const drive of Object.keys(fast)) for (const quick of [false,true]) {
    const { live } = new Run(lab,{...lab.opens,drive,...(quick ? {...fast[drive],friction:20,load:0,regeneration:100,hotFilm:300,coldFilm:300} : {})}).frame;
    live.kick(150);
    live.kick(100);
    live.run(quick ? 15 : 10);
    live.touch({braked:true});
    let last = live.pad.T;
    for (let i=0;i<400 && !live.standing && !live.pad.cracked;++i) { live.run(.02); if (live.padPower>0 && i<3) { assert.ok(live.pad.T>last); last = live.pad.T; } }
    assert.equal(!!live.pad.cracked,quick,`${drive} ${live.pad.T}`);
    if (!quick) { assert.ok(live.pad.T<330); continue; }
    assert.ok(Math.abs(live.pad.cracked-padLimit)<scatter+60);
    assert.ok(!live.braked && live.touch({braked:true})===false && !live.braked);
    live.newPad();
    live.touch({braked:true});
    assert.ok(live.braked && live.pad.T===295);
    live.touch({braked:false});
    live.pad.T = 800;
    live.coolPad(60);
    assert.ok(live.pad.T<310);
  }
  for (const T of [100,300,650,930,1000,1300]) assert.match(padColour(T),/^rgb\(\d+,\d+,\d+\)$/);
  assert.doesNotMatch(padPieces(62,([x,,z]) => [x,z],.5),/NaN/);
  assert.equal(padPieces(62,([x,,z]) => [x,z],4),"");
});
