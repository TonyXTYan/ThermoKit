import { test } from "node:test";
import assert from "node:assert/strict";
import { randomFrom, Run } from "../labs/kit/run.js";
import { acceptance, flipCost, isingCritical, spontaneous, squareIsing, spinThresholds } from "../js/ising.js";
import { coexistence, equilibriumFluid, pressure } from "../js/phases.js";
import { ising } from "../labs/ising.js";
import { phases } from "../labs/phases.js";

const close = (a,b,tol=1e-12) => assert.ok(Math.abs(a-b) <= tol, a+" vs "+b);

test("Ising flip rates obey detailed balance for all local environments", () => {
  for (const field of [-.5,0,.21]) for (const t of [.5,2,4]) {
    for (const s of [-1,1]) for (let k = -4; k <= 4; k+=2) {
      const cost = flipCost(s,k,field);
      close(cost, s*(k+field) - (-s*(k+field)));
      close(Math.log(acceptance(cost,t)/acceptance(-cost,t)), -cost/t);
    }
  }
  close(isingCritical, 2.269185314213022);
  close(spontaneous(2), .911319377877496);
  assert.equal(spontaneous(isingCritical), 0);
  assert.equal(spontaneous(4), 0);
  assert.throws(()=>spontaneous(-1), RangeError);
});

test("Ising sweep energy matches recounting every periodic bond and field", () => {
  for (const start of ["up","random","down"]) for (const size of [3,8,24]) {
    const field = -.35, n = size*size;
    const model = squareIsing({size,start,temp:2.4,field},randomFrom(1));
    for (let i=0; i<=30; i++) {
      const step = i === 0 ? model.initial : model.sweep();
      const spins = model.snapshot(), at = (x,y)=>spins[(y%size)*size + x%size];
      let energy = 0;
      for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
        energy -= at(x,y)*(at(x+1,y) + at(x,y+1) + field);
      }
      assert.equal(step.up, spins.filter(s=>s===1).length);
      assert.equal(step.m, (2*step.up-n)/n);
      close(step.energy,energy/n);
      if (i) assert.ok(step.accepted>=0 && step.accepted<=1);
    }
  }
});

test("Ising heat bath agrees with both local Boltzmann weights to half a threshold unit", () => {
  for (const field of [-.5,0,.21]) for (const t of [.5,2,4]) {
    const table = spinThresholds(t,field);
    for (let k=0;k<=4;k++) {
      const weight = Math.exp((2*k-4+field)/t);
      const exact = weight / (weight + 1/weight);
      close(table[k]/2**31,exact,2**-32 + Number.EPSILON);
    }
  }
});

test("heat bath and Metropolis start alike, each heat-bath pass measures distinct changed sites", () => {
  const p = {size:8, temp:2.2, field:-.07, start:"random"};
  const model = squareIsing({...p,sampler:"bath"},randomFrom(5));
  let before = squareIsing(p,randomFrom(5)).snapshot();
  assert.deepEqual(model.snapshot(),before);
  for (let j=0;j<32;j++) {
    const {m,energy,accepted} = model.sweep(), now = model.snapshot();
    assert.equal(accepted,now.filter((s,i)=>s!==before[i]).length/64);
    const total = now.reduce((a,b)=>a+b,0);
    let bonds = 0;
    for (let i=0;i<64;i++) {
      bonds -= now[i]*(now[(i+8)%64]+now[i%8===7 ? i-7 : i+1]);
    }
    close(energy,(bonds-p.field*total)/64);
    assert.equal(m,total/64);
    before = now;
  }
  assert.throws(()=>squareIsing({...p,size:9,sampler:"bath"},randomFrom(5)),RangeError);
});

test("Ising simulation samples the small-lattice Boltzmann distribution", () => {
  // Enumerate 2⁹ states independently, including a uniform external field.
  const temp = 3, size = 3, field = .2;
  let z = 0, weighted = 0;
  for (let bits=0;bits<512;bits++) {
    const spin = (x,y) => 2*((bits >> (x%3+3*(y%3))) & 1)-1;
    let e = 0;
    for (let x=0;x<3;x++) for (let y=0;y<3;y++) {
      e -= spin(x,y)*(spin(x+1,y)+spin(x,y+1)+field);
    }
    const weight = Math.exp(-e/temp);
    z += weight;
    weighted += e*weight;
  }
  const model = squareIsing({temp,size,field,start:"random"}, randomFrom(139));
  let mean = 0;
  for (let i=0;i<50000;i++) mean += model.sweep().energy/50000;
  close(mean,weighted/(9*z),.03);
});

test("all subcritical isotherms satisfy Maxwell's equal area and pressure conditions", () => {
  for (const t of [...Array.from({length:200},(_,i)=>.8+i*.001),.99999,.99999999]) {
    const {liquid:a,vapour:b,p} = coexistence(t);
    assert.ok(1/3 < a && a < 1 && 1 < b && p > 0 && p < 1);
    close(pressure(t,a),p);
    close(pressure(t,b),p);
    const primitive = v => 8*t/3*Math.log(3*v-1) + 3/v;
    close(primitive(b)-primitive(a), p*(b-a));
    for (const fraction of [0,.1,.6,.999,1]) {
      const v=(1-fraction)*a+fraction*b;
      const result = equilibriumFluid(t,v);
      close(result.fraction,fraction,1e-11);
      close(result.p,p);
    }
    assert.equal(equilibriumFluid(t,.5).state, "Liquid");
    assert.equal(equilibriumFluid(t,4.5).state, "Vapour");
  }
});

test("van der Waals critical point terminates the two-phase dome", () => {
  assert.deepEqual(coexistence(1), {liquid:1, vapour:1, p:1});
  assert.equal(coexistence(1.05), null);
  assert.equal(equilibriumFluid(1,1).state, "Critical point");
  close(pressure(1,1),1);
  for (const v of [.5,.75,1,1.5,2]) {
    // At T = Tc the numerator of p−1 is a perfect cube.
    close((pressure(1,v)-1)*v*v*(3*v-1),-3*(v-1)**3);
    assert.equal(equilibriumFluid(1.1,v).fraction,null);
    close(equilibriumFluid(1.1,v).p, pressure(1.1,v));
  }
  assert.throws(()=>coexistence(.6),RangeError);
  assert.throws(()=>equilibriumFluid(.9,1/3),RangeError);
});

test("Ising sweeps replay on seek, independent of frame intervals", () => {
  const run = new Run(ising, {}, {seed:67});
  for (let i=0;i<500;i++) run.advance(.1);
  const previous = run.frame;
  run.seek(128);
  run.seek(50);
  assert.deepEqual(run.frame,previous);
  assert.equal(previous.history.length,51);
  close(previous.order, previous.history.slice(1).reduce((a,s)=>a+Math.abs(s.m)/50,0));
});

test("both matter labs show finite plots in each regime and at both extremes", () => {
  for (const demo of [ising,phases]) {
    const cases = demo.presets.map(([,settings])=>settings);
    cases.push(...(demo === phases ? [{temp:1.15,volume:.5},{temp:.8,volume:4.5}]
      : [{temp:.5,size:32,start:"up",field:.5},{temp:4,size:8,start:"down",field:-.5}]));
    for (const settings of cases) {
      const run = new Run(demo,settings,{seed:55});
      for (const t of [0,run.end]) {
        run.seek(t);
        const f = run.frame;
        const svg = demo.pictures.stage(f);
        assert.doesNotMatch(svg,/NaN|undefined|Infinity/);
        if (demo === phases) assert.equal((svg.match(/<circle /g)||[]).length,96);
        for (const key of demo.plots) {
          assert.doesNotMatch(demo.pictures.chart(f,key),/NaN|undefined|Infinity/);
          assert.doesNotMatch(JSON.stringify(demo.info(f,key)),/NaN|undefined|Infinity/);
        }
      }
    }
  }
});
