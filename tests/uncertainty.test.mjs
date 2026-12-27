import test from "node:test";
import assert from "node:assert/strict";
import { analyseSeries, splitRhat } from "../js/uncertainty.js";

test("all FFT lags match direct non-circular sums, including odd lengths and offsets", () => {
  for (const n of [2,3,4,15,32,127,256,511]) {
    const x = Array.from({length:n}, (_,i) => (17*i*i+23*i)%59);
    const mean = x.reduce((s,v) => s+v,0)/n;
    const cov = k => x.slice(k).reduce((s,v,i) => s+(v-mean)*(x[i]-mean),0);
    const d = analyseSeries(Float64Array.from(x,v => 1e12+v));
    assert.equal(d.mean, 1e12+mean);
    assert.ok(Math.abs(d.variance - cov(0)/(n-1)) < 1e-11);
    for (let k=0; k<n; k++) assert.ok(Math.abs(d.acf[k]-cov(k)/cov(0))<1e-12);
  }
});

test("correlated blocks inflate uncertainty, anticorrelations never increase ESS", () => {
  const d = analyseSeries([1,1,1,1,-1,-1,-1,-1]);
  // Lag sums 8, 5, 2, -1, -4, -3, -2, -1. Two positive pairs.
  assert.equal(d.lastLag,3);
  assert.ok(Math.abs(d.inefficiency-2.5)<1e-12);
  assert.ok(Math.abs(d.ess-3.2)<1e-12);
  assert.ok(Math.abs(d.mcse-Math.sqrt(2.5/7))<1e-12);
  assert.equal(d.warning,"low-ess");
  assert.equal(analyseSeries([1,-1,1,-1,1,-1]).ess,6);
});

test("stationary AR(1) approximates the known long-run variance", () => {
  let s=73, y=0;
  const x=Float64Array.from({length:65536}, () => {
    s=(Math.imul(1664525,s)+1013904223)>>>0;
    y=.8*y+s/2**32-.5;
    return y;
  });
  const d=analyseSeries(x);
  // ρ(k) = 0.8^k, 1 + 2 Σ ρ = 9.
  assert.ok(Math.abs(d.inefficiency-9)<1.5);
  assert.equal(d.warning,null);
});

test("constant and very short series never imply precise estimates", () => {
  assert.equal(analyseSeries([2,2,2,2]).mcse,null);
  assert.equal(analyseSeries([2,2,2,2]).warning,"constant");
  assert.equal(analyseSeries([2,3]).ess,null);
  for(const bad of [[],[1],[NaN,1],[1,Infinity],"22",null]) assert.throws(()=>analyseSeries(bad),RangeError);
});

test("split R-hat responds to shifts between runs and inside one run", () => {
  const a=[0,1,2,999,0,1,2], b=a.map(v=>v+10);
  assert.equal(splitRhat([a,a]),Math.sqrt(2/3));
  assert.ok(splitRhat([a,b])>5);
  assert.ok(splitRhat([a,[0,1,2,3,10,11,12]])>4);
  assert.equal(splitRhat([[0,0,0,0],[1,1,1,1]]),null);
  assert.throws(()=>splitRhat([a,b.slice(1)]),RangeError);
  assert.throws(()=>splitRhat([a]),RangeError);
});

test("batch means use complete batches and include all observations in the mean", () => {
  const d=analyseSeries([1,1,1,2,2,2,3,3,3,2],{method:"batch"});
  assert.equal(d.mean,2);
  assert.equal(d.width,3);
  assert.equal(d.count,3);
  assert.equal(d.warning,"few-batches");
  assert.ok(Math.abs(d.mcse-Math.sqrt(3/10))<1e-12);
  assert.throws(()=>analyseSeries([1,2],{method:"unknown"}),RangeError);
});

test("variance underflow is not reported as a frozen chain", () => {
  assert.throws(()=>analyseSeries([0,0,0,0,0,0,0,3e-162]),RangeError);
  const x=[1,0,0,1,3,2,0,1];
  for (const method of ["batch","geyer"]) {
    const full=analyseSeries(x,{method});
    assert.deepEqual(analyseSeries(x,{method,includeAcf:false}),{...full,acf:null});
  }
});
