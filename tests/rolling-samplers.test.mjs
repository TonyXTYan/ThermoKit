import { test } from "node:test";
import assert from "node:assert/strict";
import { randomFrom } from "../labs/kit/run.js";
import { entropy } from "../labs/entropy.js";
import { boltzmannLab } from "../labs/boltzmann.js";
import { quantumLab } from "../labs/quantum.js";

const labs = [entropy,boltzmannLab,quantumLab];
const sum = xs => xs.reduce((a,b)=>a+b,0);

test("a sampler checkpoint restores the visible batch and every later draw",()=>{
  for (const lab of labs) for (const [,params] of lab.presets) for (const t of [0,1,317]) {
    const random = randomFrom(123);
    let calls = 0;
    const live = lab.simulate(params,{random:()=>{ calls++; return random(); }});
    live.advance(t);
    const checkpoint = live.save();
    const data = JSON.parse(JSON.stringify(checkpoint));
    assert.equal(data.t,t);
    assert.ok(JSON.stringify(data).length<1500);

    // Restore the stream separately, without simulating the earlier batches.
    let stream = randomFrom(456);
    const replay = lab.simulate(params,{random:()=>stream()});
    stream = randomFrom(123);
    for (let i=0;i<calls;i++) stream();
    assert.equal(replay.load(data),true);
    for (const dt of [0,.25,.75,11]) {
      live.advance(dt);
      replay.advance(dt);
      assert.deepEqual(replay.frame(),live.frame());
      assert.deepEqual(replay.save(),live.save());
    }
    assert.deepEqual(checkpoint,data);
    assert.equal(live.load(checkpoint),true);
    assert.deepEqual(live.save(),data);
  }
});

test("malformed samples and inconsistent totals cannot replace a running sampler",()=>{
  for (const lab of labs) {
    const sim = lab.simulate(lab.presets[0][1],{random:randomFrom(41)});
    sim.advance(200);
    const before = sim.save();
    const bad = [null,{},[],...[-1,.5,"2",2**53].map(t=>({...before,t}))];
    function corrupt(change) {
      const data = sim.save();
      change(data);
      bad.push(data);
    }
    if (lab===entropy) {
      corrupt(s=>s.sites[0][0]++);
      corrupt(s=>s.counts[0]++);
      corrupt(s=>s.last.indices[0]=s.sites[0].length);
      corrupt(s=>s.last.donor="<script>");
      corrupt(s=>s.last.step=before.t+1);
      corrupt(s=>s.last=null);
    } else if (lab===boltzmannLab) {
      corrupt(s=>s.batch[0]="<script>");
      corrupt(s=>s.batch[1]=6);
      corrupt(s=>s.totals[0]++);
      corrupt(s=>s.totals=[0,0,0,0,0,42*(s.t+1)]);
    } else {
      corrupt(s=>s.trials[0][1]="<script>");
      corrupt(s=>s.trials[0][2]=2);
      corrupt(s=>s.trials.pop());
      corrupt(s=>s.totals[0]=0);
      corrupt(s=>s.totals[2]=12*(s.t+1)+1);
    }
    for (const data of bad) {
      assert.equal(sim.load(data),false);
      assert.deepEqual(sim.save(),before);
    }
  }
});

test("long runs label and include the full sample, also beyond 32-bit counts",()=>{
  for (const t of [10_000_000,2**32+1]) for (const lab of labs) {
    const params = lab.presets[0][1];
    const sim = lab.simulate(params,{random:randomFrom(42)});
    // Repeat the initial batch, or reject transfers from the initially empty B.
    const saved = sim.save();
    saved.t = t-1;
    if (lab===entropy) saved.counts[sim.frame().a] = t-1;
    else saved.totals = saved.totals.map(n=>n*t);
    assert.equal(sim.load(saved),true);
    sim.advance(1);
    const f = {...sim.frame(),params};
    const svg = lab.pictures.stage(f)+lab.plots.map(p=>lab.pictures.chart(f,p)).join("");
    assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    if (lab===entropy) {
      assert.equal(sum(f.counts),t);
      assert.ok(svg.includes(t+" attempts"));
    } else if (lab===boltzmannLab) {
      assert.equal(f.draws,42*(t+1));
      assert.deepEqual(f.measured,f.counts.map((n,i)=>(saved.totals[i]+n)/f.draws));
      assert.ok(svg.includes(f.draws+" samples"));
    } else {
      assert.equal(f.draws,12*(t+1));
      for (const [i,key] of ["be","mb","fd"].entries()) {
        const latest = sum(f.trials.map(s=>s[key]));
        assert.equal(f.observed[key],(saved.totals[i]+latest)/f.draws);
      }
      assert.ok(svg.includes("Mean of "+f.draws));
    }
  }
});
