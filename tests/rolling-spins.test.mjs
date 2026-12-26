import { test } from "node:test";
import assert from "node:assert/strict";
import { randomFrom, Run } from "../labs/kit/run.js";
import { defaults } from "../labs/kit/define.js";
import { squareIsing } from "../js/ising.js";
import { latticeKernel } from "../js/lattice-kernel.js";
import { latticeLaw } from "../js/lattice.js";
import { ising } from "../labs/ising.js";
import { lattice } from "../labs/lattice.js";

const magnet = {...defaults(ising),size:8,field:-.07};
const gas = {...defaults(lattice),size:16,compute:"cpu"};
const start = (demo,params) => demo.simulate(params,{random:randomFrom(41)});
const now = ({paint,restore,history,...frame}) => frame;
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-12, a+" vs "+b);
const mean = values => values.reduce((a,b)=>a+b,0)/values.length;

test("only the last 601 readings remain, while Ising averages include every completed sweep",()=>{
  const sim = start(ising,magnet), model = squareIsing(magnet,randomFrom(41));
  sim.advance(600.9);
  sim.advance(731.2);
  const f = sim.frame(), samples = Array.from({length:1332},()=>model.sweep().m);
  assert.equal(f.step,samples.length);
  assert.deepEqual(f.spins,model.snapshot());
  assert.deepEqual(f.history.map(s=>s.m),samples.slice(-601));
  for (const i of [0,300,600]) {
    const prefix = samples.slice(0,f.step-600+i);
    close(f.history[i].mean,mean(prefix));
    close(f.history[i].order,mean(prefix.map(Math.abs)));
  }
});

test("lattice density follows the absolute kernel counter and spread follows the last 60 sweeps",()=>{
  const sim = start(lattice,gas), kernel = latticeKernel(gas.size), cells = sim.frame().cells.slice();
  const seed = Math.floor(randomFrom(41)()*2**32);
  const thresholds = Uint32Array.from([0,1,2,3,4],k=>Math.round(latticeLaw(gas.temp,gas.mu,k).fill*2**31));
  const samples = [];
  for (let i=0; i<1257; i++) {
    kernel.sweep(cells,thresholds,seed,i);
    samples.push(mean(cells));
  }
  sim.advance(1257);
  const f = sim.frame(), recent = samples.slice(-60);
  assert.deepEqual(f.cells,cells);
  assert.deepEqual(f.history,samples.slice(-601));
  assert.equal(f.n,60);
  close(f.sigma,Math.sqrt(mean(recent.map(v=>v*v))-mean(recent)**2));

  const saved = sim.save();
  saved.t += 2**32;
  assert.ok(sim.load(saved));
  kernel.sweep(cells,thresholds,seed,saved.t);
  sim.advance(1);
  assert.deepEqual(sim.frame().cells,cells);

  // Editing after 2³² sweeps must preserve both words of the stream offset.
  sim.frame().paint(0,0,0,1);
  cells[0] = 1;
  const {grid,origin,epoch} = sim.frame().snapshot;
  assert.equal(epoch,1);
  assert.equal(origin+epoch*2**32,saved.t+1);
  const replay = start(lattice,gas);
  for (const bad of [-1,.5,2**21]) assert.equal(replay.frame().restore(grid,origin,bad),false);
  assert.ok(replay.frame().restore(grid,origin,epoch));
  kernel.sweep(cells,thresholds,seed,saved.t+1);
  replay.advance(1);
  sim.advance(1);
  assert.deepEqual(replay.frame().cells,cells);
  assert.deepEqual(replay.save(),sim.save());
  assert.ok(replay.load(sim.save()));
});

test("a compact checkpoint restores the grid, statistics and subsequent sweeps",()=>{
  for (const [lab,params] of [[ising,{...magnet,size:24}],[lattice,gas]]) {
    for (const t of [0,2,60,731]) {
      const sim = start(lab,params);
      sim.advance(t);
      const checkpoint = JSON.parse(JSON.stringify(sim.save()));
      assert.equal(checkpoint.grid.length,Math.ceil(params.size**2/6));
      assert.ok(JSON.stringify(checkpoint).length<600);
      const random = randomFrom(41), other = lab.simulate(params,{random});
      // The recorder restores the cursor separately. Each proposal draws
      // a site and a uniform variate for acceptance, even for downhill flips.
      if (lab===ising) for (let i=0; i<2*t*params.size**2; i++) random();
      assert.ok(other.load(checkpoint));
      assert.ok(other.frame().history.length<=60);
      for (const dt of [0,.7,.3,42,611]) {
        sim.advance(dt);
        other.advance(dt);
        assert.deepEqual(now(other.frame()),now(sim.frame()));
        assert.deepEqual(other.save(),sim.save());
      }
      assert.deepEqual(other.frame().history,sim.frame().history);
    }
  }
});

test("painting and bath changes rebase at the absolute sweep, with or without the original grid",()=>{
  const sim = start(lattice,gas);
  sim.advance(1234.5);
  sim.frame().paint(2,5,1,1);
  assert.equal(sim.t,0);
  assert.equal(sim.frame().snapshot.origin,1234);
  sim.advance(703.9);
  const params = {...gas,mu:-1.96};
  sim.set(params,["mu"]);
  const {grid,origin} = sim.frame().snapshot;
  assert.equal(origin,1937);
  assert.equal(sim.frame().n,0);
  sim.advance(801);
  const checkpoint = sim.save();
  const restored = start(lattice,params), shared = start(lattice,params);
  assert.ok(restored.frame().restore(grid,origin));
  assert.ok(restored.load(checkpoint));
  assert.ok(shared.load(checkpoint));
  sim.advance(43);
  for (const other of [restored,shared]) {
    other.advance(43);
    assert.deepEqual(other.save(),sim.save());
    other.seek(0);
    other.seek(sim.t);
    assert.deepEqual(other.save(),sim.save());
  }
  assert.deepEqual(restored.frame().snapshot,{grid,origin});
});

test("malformed checkpoint data leaves the current simulation intact",()=>{
  for (const [lab,params] of [[ising,magnet],[lattice,gas]]) {
    const sim = start(lab,params);
    sim.advance(681);
    const before = sim.save();
    const corrupt = [{t:-1},{t:1.5},{t:2**53},{grid:[]},{grid:""},{grid:"!"+before.grid.slice(1)}];
    if (lab===ising) corrupt.push({sum:Infinity},{abs:-1},{abs:682},{flips:null},{flips:65});
    else corrupt.push({origin:-1},{counts:[]},{counts:before.counts.with(-1,-1)},
      {counts:before.counts.with(-1,(before.counts.at(-1)+1)%257)},{backend:"<script>"});
    for (const data of [null,{},...corrupt.map(edit=>({...before,...edit}))]) {
      assert.equal(sim.load(data),false);
      assert.deepEqual(sim.save(),before);
    }
  }
});

test("sweep labels and the trace marker follow the playhead, and ordinary runs still stop at 600",()=>{
  for (const [lab,params] of [[ising,magnet],[lattice,gas]]) {
    const run = new Run(lab,params,{seed:41});
    run.advance(1234);
    assert.equal(run.t,600);
    const sim = start(lab,params);
    sim.advance(1234);
    const f = {...sim.frame(),params};
    assert.match(lab.info(f,"trace").description,/after 1234 sweeps/);
    for (const plot of lab===ising ? ["trace","energytrace"] : ["trace"]) {
      assert.match(lab.pictures.chart(f,plot),/<circle cx="489"/);
      const svg = lab.pictures.chart({...f,window:[934,1534]},plot);
      assert.match(svg,/<circle cx="284"/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
    }
  }
});
