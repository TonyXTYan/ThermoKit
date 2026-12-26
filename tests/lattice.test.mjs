import { test } from "node:test";
import assert from "node:assert/strict";
import { latticeLaw, correlations, latticeSimulation } from "../js/lattice.js";
import { lattice } from "../labs/lattice.js";
import { Run } from "../labs/kit/run.js";

const lab = (settings={}) => new Run(lattice,settings,{seed:42});
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-12,a+" vs "+b);

test("four bonds give the Ising field and the same conditional occupation",()=>{
  for (const temp of [.15,.35,.5673,1.2]) for (const mu of [-3,-2.15,-2,-1.92,-1]) {
    for (let k=0;k<=4;k++) {
      const {fill,field,critical} = latticeLaw(temp,mu,k);
      const spinSum = 2*k-4;
      close(fill,(1+Math.tanh((spinSum+field)/(4*temp)))/2);
      close(fill + latticeLaw(temp,-4-mu,4-k).fill,1);
      close(Math.sinh(1/(2*critical)),1);
      const threshold = Math.round(fill * 2**31);
      assert.ok(threshold>0 && threshold<2**31);
    }
  }
  for (const args of [[0,-2,4],[1,Infinity,1],[.5,-1,1.5],[.8,-2,5]]) {
    assert.throws(()=>latticeLaw(...args),RangeError);
  }
});

test("the coldest, emptiest reservoir can still insert a particle",()=>{
  const sim = latticeSimulation({size:16,temp:.15,mu:-3,compute:"cpu",start:"vapour"},{random:()=>0});
  // For this offset the counter for site zero gives the smallest possible draw.
  assert.ok(sim.frame().restore("A".repeat(43),2415743976));
  sim.seek(1);
  assert.equal(sim.frame().cells[0],1);
});

test("an alternating grid has axial correlations (−1)^r and the first crossing is interpolated",()=>{
  const cells = Uint8Array.from({length:256},(_,i)=>(i+Math.floor(i/16))%2);
  const c = correlations(cells,16);
  assert.deepEqual(c.values,[1,-1,1,-1,1,-1,1,-1,1]);
  close(c.length,(1-Math.exp(-1))/2);
  for (const n of [0,1]) assert.deepEqual(correlations(cells.fill(n),16),{values:[],length:null});
});

test("a wrapped brush reaches the opposite edges and settings preserve the preparation",()=>{
  const run = lab({size:16,start:"vapour"});
  run.frame.paint(0,0,1,1);
  run.seek(0);
  assert.deepEqual([...run.frame.cells.keys()].filter(i=>run.frame.cells[i]),[0,1,15,16,240]);
  run.frame.paint(0,0,0,0);
  run.seek(0);
  close(run.frame.rho,4/256);
  run.seek(21);
  const prev = run.frame;
  run.set({representation:"spins",compute:"cpu",pace:22,radius:0});
  assert.equal(run.t,21);
  assert.deepEqual(run.frame.cells,prev.cells);
  assert.deepEqual(run.frame.history,prev.history);
  run.set({mu:-2.1,temp:.54});
  assert.equal(run.t,0);
  assert.deepEqual(run.frame.cells,prev.cells);
  assert.equal(run.frame.snapshot.origin,21);
  assert.equal(run.frame.sigma,null);
  run.set({start:"slab"});
  assert.equal(run.frame.rho,.5);
  assert.equal(run.frame.snapshot,null);
});

test("round trips preserve the entire trajectory after painting and bath changes",()=>{
  for (const size of [16,64,96,128]) {
    const run = lab({size, start:"drop"});
    run.seek(14.55);
    run.frame.paint(4,size-1,3,1);
    run.seek(0);
    run.advance(8.3);
    run.set({mu:-1.98});
    run.advance(10.4);
    const f = run.frame, {grid,origin} = f.snapshot;
    assert.equal(origin,22);
    const other = lab(run.params);
    for (const [code,start] of [[grid+"A",origin],[grid,-1],["%"+grid.slice(1),origin],[grid,2**32]]) {
      assert.equal(other.frame.restore(code,start),false);
    }
    assert.equal(other.frame.restore(grid,origin),true);
    other.seek(10.4);
    run.seek(3);
    run.advance(7.4);
    for (const k of ["rho","correlation","cells","snapshot","history","sigma"]) {
      assert.deepEqual(other.frame[k],f[k]);
      assert.deepEqual(run.frame[k],f[k]);
    }
  }
});

test("spread is a population statistic on 60 completed sweeps at most",()=>{
  const run = lab({start:"bubble"});
  for (const t of [0,1,2,59,60,67,512]) {
    run.seek(t);
    const f = run.frame, readings = f.history.slice(Math.max(1,t-59));
    assert.equal(f.n,Math.min(60,t));
    if (t<2) assert.equal(f.sigma,null);
    else {
      const mean = a=>a.reduce((x,y)=>x+y,0)/a.length;
      close(f.sigma,Math.sqrt(mean(readings.map(v=>v*v))-mean(readings)**2));
    }
  }
});

test("a single particle or vacancy is distinguishable from an entirely uniform grid",()=>{
  for (const [start,value,percent] of [["vapour",1,"0.01%"],["liquid",0,"99.99%"]]) {
    const run = lab({size:128,start});
    run.frame.paint(0,0,0,value);
    run.seek(0);
    const f = {...run.frame,params:run.params};
    assert.ok(lattice.pictures.stage(f).includes(">"+percent+"<"));
    assert.ok(lattice.info(f,"phase").description.includes(percent));
  }
});
