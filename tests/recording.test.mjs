import { test } from "node:test";
import assert from "node:assert/strict";
import { labs } from "../labs/models.js";
import { randomFrom } from "../labs/kit/run.js";
import { galleryRun } from "../labs/recording.js";

const seed = 725;
const experiments = labs.filter(d=>d.stats && !d.static);
const newRun = (demo,settings={})=>galleryRun(demo,settings,{seed});
const time = x=>+x.toFixed(6);
function reopen(demo,run) {
  const options = new URLSearchParams({t:run.t,...run.frame.snapshot});
  run.recording.write(options);
  const shared = new URLSearchParams(options.toString());
  const other = newRun(demo,run.params);
  if (shared.has("grid")) {
    assert.ok(other.frame.restore(shared.get("grid"),+shared.get("origin"),+shared.get("epoch")));
  }
  other.recording.open(shared);
  other.seek(other.t);
  assert.equal(other.recording.start,run.recording.start);
  assert.equal(other.recording.head,run.recording.head);
  assert.equal(other.t,run.t);
  return other;
}

function state(frame) {
  const {history,trace,window,paint,restore,backend,...data} = frame;
  return data;
}

test("Ising heat bath restores the counter after rollover and keeps the run across backend changes",()=>{
  const demo = experiments.find(d=>d.name==="ising");
  const run = newRun(demo,{sampler:"bath",size:8,field:-.07});
  run.advance(1371);
  const final = run.frame;
  run.seek(881);
  const selected = run.frame;
  assert.equal(run.set({compute:"cpu"}),"kept");
  assert.deepEqual(run.frame.spins,selected.spins);
  const other = reopen(demo,run);
  assert.deepEqual(other.frame.spins,selected.spins);
  other.seek(1371);
  assert.deepEqual(other.frame.spins,final.spins);
  assert.deepEqual(other.frame.history,final.history);
  run.seek(1371);
  run.advance(1);
  other.advance(1);
  assert.deepEqual(other.frame.spins,run.frame.spins);
  assert.equal(other.set({sampler:"metropolis"}),"fresh");
  assert.equal(other.t,0);
});

for (const demo of experiments) {
  test(demo.name+" keeps the same sample through rollover, scrubbing, sharing and resuming",()=>{
    const run = newRun(demo);
    const {step,end} = demo.clock;
    const capacity = Math.round(end/step);
    const startAt = time(2*end+11*step);
    run.advance(end);
    for (let j=0;j<47;j++) run.advance(end/47);
    run.advance(startAt-run.t);
    const r = run.recording;
    assert.equal(r.head,startAt);
    assert.equal(r.start,time(startAt-end));
    assert.ok(r.count<=34);
    const fine = time(r.start+2*step);
    run.seek(fine);
    const other = reopen(demo,run);
    for (const t of [r.start, fine, r.head, time(r.head-17*step), time(r.head+step),time(r.head+end/2)]) {
      const raw = demo.simulate(run.params,{random:randomFrom(seed)});
      raw.advance(t);
      const reference = raw.frame();
      for (const view of [run,other]) {
        view.seek(t);
        const f = view.frame;
        assert.deepEqual(state(f),state(reference));
        if (f.history || f.trace) {
          const list = f.history ?? f.trace;
          const length = Math.round((t-view.recording.start)/step)+1;
          assert.equal(list.length,length);
          assert.deepEqual(list,(reference.history??reference.trace).slice(-length));
          assert.ok(length<=capacity+1);
        }
        assert.deepEqual(f.window,[view.recording.start,view.recording.head]);
      }
      raw.destroy?.();
    }
    run.seek(0);
    assert.equal(run.t,run.recording.start);
    run.reset();
    assert.equal(run.recording.head,0);
    assert.equal(run.t,0);
    run.close();
    other.close();
  });
}

test("rewinding and then painting or changing the bath discards the old lattice future",()=>{
  const demo = experiments.find(d=>d.name==="lattice");
  const run = newRun(demo,{start:"drop"});
  run.advance(1135);
  run.seek(864);
  run.frame.paint(3,5,3,1);
  run.seek(0);
  assert.equal(run.recording.head,0);
  assert.equal(run.frame.snapshot.origin,864);
  run.advance(726);
  run.seek(412);
  const other = reopen(demo,run);
  assert.deepEqual(run.frame.cells,other.frame.cells);
  assert.deepEqual(run.frame.history,other.frame.history);
  assert.deepEqual(run.frame.snapshot,other.frame.snapshot);
  for (const view of [run,other]) {
    const before = view.frame.cells;
    view.set({mu:-1.77});
    assert.equal(view.recording.head,0);
    assert.equal(view.frame.snapshot.origin,864+412);
    assert.deepEqual(before,view.frame.cells);
    view.advance(45);
  }
  assert.deepEqual(run.frame.cells,other.frame.cells);
});

test("an untrusted URL can request only bounded replay work",()=>{
  for (const demo of experiments) {
    const run = newRun(demo);
    const options = new URLSearchParams({t:"9e40",latest:"9e42",checkpoint:'{"data":{"t":2},"state":0}'});
    run.recording.open(options);
    assert.ok(run.recording.head < 2*demo.clock.end);
    assert.ok(run.t>=0 && run.t<=run.recording.head);
    assert.doesNotThrow(()=>run.frame);
  }
});

test("finite processes, cycles and static plots retain their normal clocks",()=>{
  assert.equal(experiments.length,9);
  for (const demo of labs.filter(d=>!experiments.includes(d))) {
    const run = newRun(demo);
    assert.equal(run.recording,undefined);
    assert.ok(Number.isFinite(run.end));
    run.advance(run.end*3);
    assert.equal(run.t,run.end);
  }
});

test("a link retains fractional motion right before checkpoint eviction",()=>{
  for (const name of ["mixing","brownian","entropy","lattice"]) {
    const demo = experiments.find(d=>d.name===name);
    const run = newRun(demo);
    const {step,end} = demo.clock;
    const stride = Math.ceil(Math.round(end/step)/32);
    for (const n of [1,3]) {
      run.advance(time(end+(stride*n-.4)*step)-run.t);
      const other = reopen(demo,run);
      assert.deepEqual(state(run.frame),state(other.frame));
      other.close();
    }
    run.close();
  }
});

test("a tool that misses every atom leaves no old future behind",()=>{
  const demo = experiments.find(d=>d.name==="temperature");
  for (let seed=1;seed<9;seed++) {
    const run = newRun(demo,{how:"atoms",joined:"off"},{seed});
    run.advance(3);
    // One atom is rarely struck in so short a time.
    run.recording.touch({tool:"torch",who:[0],dt:.001});
    run.seek(run.t);
    assert.equal(run.t,0);
    assert.equal(run.recording.head,0);
    run.advance(2);
    const then = state(run.frame);
    run.seek(.5); run.seek(2);
    assert.deepEqual(state(run.frame),then);
    run.close();
  }
});

test("a link to a changed state goes on with the same chances",()=>{
  const demo = experiments.find(d=>d.name==="temperature");
  const run = newRun(demo,{mb:"magnets",joined:"on"});
  run.advance(5);
  run.recording.touch({pulse:1});
  run.seek(run.t);
  const options = new URLSearchParams();
  run.recording.write(options);
  assert.ok(options.has("edited"));
  const other = galleryRun(demo,run.params,{seed:seed+1});
  other.recording.open(new URLSearchParams(options.toString()));
  other.seek(other.t);
  for (let k=0;k<4;k++) {
    assert.deepEqual(other.frame.b.spins.down,run.frame.b.spins.down);
    run.advance(1); other.advance(1);
  }
  // A link from before, or a broken one, still opens.
  for (const next of [undefined,-1,"x"]) {
    const old = JSON.parse(options.get("edited"));
    const again = galleryRun(demo,run.params,{seed});
    again.recording.open(new URLSearchParams({edited:JSON.stringify({...old,next})}));
    assert.equal(again.recording.head,5);
    again.close();
  }
  run.close(); other.close();
});
