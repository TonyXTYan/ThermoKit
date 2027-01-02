import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../labs/kit/run.js";
import { einstein, largeSolid, multiplicity } from "../js/entropy.js";
import { mixingEntropy, places } from "../js/mixing.js";
import { diffusion } from "../js/brownian.js";
import { entropy } from "../labs/entropy.js";
import { galleryRun } from "../labs/recording.js";
import { mixing } from "../labs/mixing.js";
import { brownian } from "../labs/brownian.js";

const close = (a,b,tol=1e-12) => assert.ok(Math.abs(a-b)<tol,a+" vs "+b);
const sum = xs => xs.reduce((a,b)=>a+b,0);

test("stars and bars matches explicit states and normalises over every split", () => {
  function count(n,q) {
    if (n===1) return 1;
    return sum(Array.from({length:q+1},(_,i)=>count(n-1,q-i)));
  }
  for (let n=1;n<=5;n++) for (let q=0;q<=9;q++) assert.equal(multiplicity(n,q),BigInt(count(n,q)));
  for (const n of [2,3,16,64]) {
    const total = 2*n;
    const m = Array.from({length:total+1},(_,a)=>einstein(n,total,a));
    close(sum(m.map(s=>s.probability)),1);
    close(sum(m.map((s,a)=>a*s.probability)),n);
    // Beta-binomial variance for total = 2n and symmetric shapes n, n.
    close(sum(m.map((s,a)=>(a-n)**2*s.probability)),2*n*n/(2*n+1));
    assert.equal(Math.max(...m.map(s=>s.entropy)),m[n].entropy);
    for (const [a,s] of m.entries()) {
      close(s.probability,m[total-a].probability);
      close(1/s.temperature,Math.log(Number(multiplicity(n,a+1))/Number(multiplicity(n,a))));
    }
  }
  assert.equal(largeSolid(0),0);
  close(largeSolid(1),Math.log(4));
  const gap = n => largeSolid(1)-einstein(n,2*n,n).entropy/(2*n);
  assert.ok(gap(2)>gap(16) && gap(16)>gap(64) && gap(64)>0);
  assert.throws(()=>einstein(2,3,4),RangeError);
});

test("energy exchange conserves quanta at every attempt and samples rejected moves", () => {
  const run = new Run(entropy,{n:3,share:100},{seed:122});
  let falls = 0, stays = 0;
  for (let i=0;i<400;i++) {
    const before = run.frame;
    run.step();
    const {sites,a,b,steps,counts,splits} = run.frame;
    assert.equal(a+b,6);
    assert.equal(sum(sites[0]),a);
    assert.equal(sum(sites[1]),b);
    assert.equal(sum(counts),steps);
    assert.equal(counts[a],before.counts[a]+1);
    assert.ok(sites.flat().every(c=>c>=0));
    if (a===before.a) stays++;
    if (splits[a].entropy<splits[before.a].entropy) falls++;
  }
  assert.ok(falls>0 && stays>0);
  const before = run.frame;
  run.set({speed:"fast"});
  assert.deepEqual(run.frame,before);
  run.seek(run.end);
  const {counts,splits,steps} = run.frame;
  counts.forEach((count,i)=>close(count/steps,splits[i].probability,.012));
});

test("free expansion, two distinct gases and the Gibbs paradox", () => {
  for (const count of [40,80,160]) {
    close(mixingEntropy("vacuum",count,.5),count*Math.log(2));
    close(mixingEntropy("distinct",count,.5),count*Math.log(2));
    for (const left of [20,45,50,80]) {
      const x = left/100;
      close(mixingEntropy("distinct",count,x),count*x*Math.log(1/x)+count*(1-x)*Math.log(1/(1-x)));
      close(mixingEntropy("same",count,x),0);
      for (const mode of ["vacuum","distinct","same"]) {
        const run = new Run(mixing,{count,left,mode},{seed:19});
        assert.equal(run.frame.change,0);
        assert.equal(run.frame.la,mode==="vacuum" ? count:Math.round(count*x));
        assert.equal(run.frame.lb,0);
        for (const t of [.01,.1,.5,2,6]) {
          run.seek(t);
          const {la,lb,change,ds} = run.frame, {u,v} = places(run.frame);
          assert.ok([u,v].every(a=>a.every(p=>p>=0 && p<=1)));
          assert.equal(u.filter(p=>p<x).length,la+lb);
          assert.ok(change<=ds+1e-10);
          assert.ok(Number.isFinite(change));
        }
      }
    }
  }
  assert.throws(()=>mixingEntropy("vacuum",10,0),RangeError);
});

test("a mixed gas sits half a kB per species below the equilibrium gain", () => {
  for (const [mode,species] of [["vacuum",1],["same",1],["distinct",2]]) for (const count of [40,160]) {
    const gaps = Array.from({length:3000},(_,seed)=>{
      const run = new Run(mixing,{mode,count,left:50},{seed});
      run.seek(6);
      return run.frame.ds-run.frame.change;
    });
    assert.ok(gaps.every(gap=>gap>=-1e-10));
    close(sum(gaps)/gaps.length,species/2,.08);
  }
});

test("the entropy plot moves from zero to the equilibrium value, and points down below zero", () => {
  const spot = (svg,name) => +svg.match(new RegExp('<circle class="'+name+'" cx="[^"]+" cy="([^"]+)"'))?.[1];
  for (const mode of ["vacuum","distinct"]) {
    const run = galleryRun(mixing,{mode,count:5000,left:35},{seed:3});
    const draw = () => mixing.pictures.chart({...run.frame,params:run.params},"entropy");
    const goal = spot(draw(),"target"), heights = [0,.1,.3,.8,6].map(t=>{ run.seek(t); return spot(draw(),"now"); });
    assert.equal(heights[0],258);
    for (let k=1;k<4;k++) assert.ok(heights[k]<heights[k-1],"it climbs");
    close(heights.at(-1),goal,.5);
    assert.ok(heights.every(h=>h>=goal-.011));
  }
  const run = galleryRun(mixing,{mode:"same",count:200},{seed:3});
  run.seek(1);
  const {v} = places(run.frame), who = Array.from(v,(_,i)=>i);
  run.recording.touch({who,to:{u:who.map(()=>.1),v:Array.from(v)}});
  run.seek(run.t);
  const svg = mixing.pictures.chart({...run.frame,params:run.params},"entropy");
  assert.match(svg,/Now −0\.693 · equilibrium 0\.000/);
  assert.match(svg,/<path[^>]*class="now"/);
  assert.doesNotMatch(svg,/NaN|undefined/);
});

test("the worked equation has one term for each expanding species", () => {
  const worked = params => {
    const run = new Run(mixing,params,{seed:1});
    return mixing.info({...run.frame,params:run.params},"entropy").substitution;
  };
  assert.equal(worked({mode:"distinct",left:20}),"ΔS/kB = 16 ln(1/0.20) + 64 ln(1/0.80) ≈ 40.03");
  assert.equal(worked({mode:"vacuum",left:50}),"ΔS/kB = 80 ln(1/0.50) ≈ 55.45");
  assert.equal(worked({mode:"same",left:50}),"ΔS/kB = 0");
});

test("Stokes–Einstein units and projected Gaussian moments", () => {
  const D = diffusion(300,.5,1);
  // With a = 0.5 μm and η = 1 mPa s, drag is 3π × 10⁻⁹ kg/s.
  close(D,1.380649e-23*300/(3*Math.PI*1e-9)*1e12);
  close(diffusion(300,1,1),D/2);
  close(diffusion(300,.5,1.5),D/1.5);
  close(diffusion(250,.5,1),D*250/300);
  assert.throws(()=>diffusion(300,0,1),RangeError);
  const samples = [];
  for (let seed=1;seed<=80;seed++) {
    const run = new Run(brownian,{tracers:256},{seed});
    assert.equal(run.frame.msd,0);
    run.seek(.8);
    const {theory,msd,xy,trace} = run.frame;
    close(theory,4*D*.8);
    close(msd,sum(xy.map(v=>v*v))/256);
    assert.equal(trace.at(-1).x,xy[0]);
    for (let i=0;i<xy.length;i+=2) samples.push([xy[i],xy[i+1]]);
  }
  const mean = f => sum(samples.map(([x,y])=>f(x,y)))/samples.length;
  close(mean(x=>x),0,.02);
  close(mean((x,y)=>y),0,.02);
  close(mean((x,y)=>x*y),0,.02);
  close(mean(x=>x*x),2*D*.8,.02);
  close(mean((x,y)=>y*y),2*D*.8,.02);
  close(mean((x,y)=>+(x*x+y*y<=4*D*.8)),1-1/Math.E,.015);
});

test("all three simulated labs seek reproducibly and draw both plots at endpoints", () => {
  for (const demo of [entropy,mixing,brownian]) for (const [,params] of demo.presets) {
    const run = new Run(demo,params,{seed:42});
    for (const t of [0,run.end/2,run.end]) {
      run.seek(t);
      const frame = {...run.frame,params:run.params};
      for (const plot of demo.plots) {
        const stage = demo.pictures.stage(frame), chart = demo.pictures.chart(frame,plot);
        assert.doesNotMatch(stage+chart+JSON.stringify(demo.info(frame,plot)),/NaN|Infinity|undefined/);
        assert.match(stage,/<circle/);
        assert.match(chart,/<path/);
      }
    }
    run.seek(run.end/2);
    const halfway = run.frame;
    run.seek(0);
    for (let i=0;i<10;i++) run.advance(run.end/20);
    // Figure data use the experiment's sampling grid. The smooth gas
    // trajectories may differ at floating-point precision in their times.
    assert.deepEqual(run.frame.trace ?? run.frame.counts,halfway.trace ?? halfway.counts);
    run.seek(run.end);
    run.seek(run.end/2);
    assert.deepEqual(run.frame,halfway);
  }
});

test("particle centres and the displayed partition give the measured occupancy", () => {
  for (const mode of ["vacuum","distinct","same"]) for (const left of [20,35,65,80]) {
    const run = new Run(mixing,{left,mode,count:160},{seed:42});
    for (const t of [0,.05,.27,.5,3]) {
      run.seek(t);
      const svg = mixing.pictures.stage(run.frame);
      const cut = +svg.match(/d="M([\d.]+) 45V267"/)[1];
      const centres = Array.from(svg.matchAll(/<circle cx="([\d.]+)"/g),m=>+m[1]);
      assert.equal(centres.length,160);
      assert.equal(centres.filter(u=>u<cut).length,run.frame.la+run.frame.lb);
    }
  }
});

test("microscope zoom changes only the calibration and keeps the sample", () => {
  const run = new Run(brownian,{},{seed:59});
  run.seek(2);
  const initial = run.frame;
  for (const [zoom,bar] of [["1",5],["1.5",3],["3",2]]) {
    assert.equal(run.set({zoom}),"look");
    assert.deepEqual(run.frame,initial);
    assert.ok(brownian.pictures.stage({...run.frame,params:run.params}).includes(bar+" μm"));
  }
});

test("large counts use powers of ten and preserve exact small values", () => {
  const run = new Run(entropy,{n:64,share:0},{seed:42});
  const info = entropy.info(run.frame,"probability");
  assert.match(info.substitution,/× 10/);
  assert.equal(info.rows[0][1],"1");
  assert.doesNotMatch(JSON.stringify(info), /\de[+-]\d/);
});
