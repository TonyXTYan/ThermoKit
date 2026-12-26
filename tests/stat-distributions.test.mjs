import { test } from "node:test";
import assert from "node:assert/strict";
import { boltzmann } from "../js/boltzmann.js";
import { quantum, occupancyProb } from "../js/quantum.js";
import { radiation } from "../js/radiation.js";
import { relativeRadiance } from "../js/blackbody.js";
import { boltzmannLab } from "../labs/boltzmann.js";
import { quantumLab } from "../labs/quantum.js";
import { radiationLab } from "../labs/radiation.js";
import { Run } from "../labs/kit/run.js";

function close(actual,expected,abs=1e-12) {
  assert.ok(Math.abs(actual-expected)<abs,actual+" vs "+expected);
}
const sum = a=>a.reduce((x,y)=>x+y,0);

test("first excited degeneracy counts states individually in the entropy",()=>{
  for (const g of [1,3,9]) for (const T of [50,400,1000]) {
    const gap = 250;
    const {prob,Z,S,C} = boltzmann({g,T,gap});
    const states = [prob[0],...Array(g).fill(prob[1]/g),...prob.slice(2)];
    close(sum(states),1);
    close(-sum(states.map(p=>p*Math.log(p))),S);
    close(prob[1]/prob[0],g*Math.exp(-gap/T));
    const r = Math.exp(-gap/T);
    close(Z,(1-r**6)/(1-r)+(g-1)*r);
    const energy = T=>gap*boltzmann({g,T,gap}).mean;
    close((energy(T+.001)-energy(T-.001))/.002,C,2e-9);
  }
  for (const args of [{g:.5},{gap:0},{T:-1},{g:0},{gap:Infinity}])
    assert.throws(()=>boltzmann(args),RangeError);
});

test("three grand canonical count laws recover their normalisations, means and fluctuations",()=>{
  for (const x of [.1,.8,1,5]) {
    const state = quantum({x});
    assert.ok(state.be>state.mb && state.mb>state.fd);
    for (const [key,sign] of [["be",1],["mb",0],["fd",-1]]) {
      const p = Array.from({length:480},(_,i)=>occupancyProb(state,i)[key]);
      close(sum(p),1);
      close(sum(p.map((v,i)=>i*v)),state[key]);
      close(sum(p.map((v,i)=>(i-state[key])**2*v)),state[key]*(1+sign*state[key]),1e-11);
      if (key==="fd") assert.ok(p.slice(2).every(v=>v===0));
    }
  }
  for (const x of [NaN,-1,0]) assert.throws(()=>quantum({x}),RangeError);
  assert.throws(()=>occupancyProb(quantum(),.5),RangeError);
});

test("independent equilibrium samples reproduce the laws and replay exactly after seeking",()=>{
  for (const lab of [boltzmannLab,quantumLab]) for (const [,params] of lab.presets) {
    const run = new Run(lab,params,{seed:979});
    run.seek(13.75);
    const sample = run.frame;
    run.seek(run.end);
    const state = run.frame;
    if (lab===boltzmannLab) {
      assert.equal(sum(state.counts),state.batch.length);
      close(sum(state.measured),1);
      state.prob.forEach((p,i)=>close(state.measured[i],p,.012));
    } else {
      assert.ok(state.trials.every(trial=>trial.fd<=1));
      for (const [key,sign] of [["be",1],["mb",0],["fd",-1]]) {
        const variance = state[key]*(1+sign*state[key]);
        close(state.observed[key],state[key],6*Math.sqrt(variance/state.draws));
      }
    }
    run.seek(5);
    for (let i=0; i<35; i++) run.advance(.25);
    assert.deepEqual(run.frame,sample);
    run.seek(run.end);
    assert.deepEqual(run.frame,state);
  }
});

test("integrating the per-micrometre spectrum recovers hemispherical power",()=>{
  for (const T of [300,5800,12000]) {
    const {peak,flux} = radiation({T});
    const spectrum = wavelength=>radiation({T,wavelength}).planck;
    const max = spectrum(peak);
    close(T*peak,2897.771955,1e-6);
    assert.ok(max>spectrum(peak*.999) && max>spectrum(peak*1.001));
    for (const wavelength of [.125,.5,3,32]) close(spectrum(wavelength)/max,relativeRadiance(T,wavelength));
    // Midpoint quadrature on log wavelength, including the Jacobian.
    let integral = 0;
    for (let i=-1000; i<3000; i++) {
      const w = peak*Math.exp((i+.5)*.005);
      integral += spectrum(w)*w*.005;
    }
    close(Math.PI*integral/flux,1);
    close(flux/T**4/5.670374419e-8,1,1e-9);
  }
  assert.ok(radiation({T:300,wavelength:.125}).ratio<1e-150);
  close(radiation({wavelength:1e7}).ratio,1,2e-7);
  for (const args of [{T:0},{wavelength:-1}]) assert.throws(()=>radiation(args),RangeError);
});

test("distribution diagrams and data stay finite for every parameter corner",()=>{
  for (const lab of [boltzmannLab,quantumLab,radiationLab]) {
    const corners = Object.entries(lab.params).reduce((all,[key,{min,max}])=>
      all.flatMap(p=>[{...p,[key]:min},{...p,[key]:max}]),[{}]);
    for (const params of corners) {
      const {frame} = new Run(lab,params,{seed:1});
      for (const plot of lab.plots) {
        const content = lab.pictures.stage(frame)+lab.pictures.chart(frame,plot)+JSON.stringify(lab.info(frame,plot));
        assert.doesNotMatch(content,/NaN|undefined|Infinity|null/);
      }
    }
  }
  assert.match(radiationLab.pictures.chart(radiation({T:300,wavelength:.125}),"radiance"),/l-5|l5 8/);
});
