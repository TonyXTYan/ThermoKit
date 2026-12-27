import test from "node:test";
import assert from "node:assert/strict";
import { coexistenceByRatio } from "../js/coexistence.js";
import { pressure, coexistence } from "../js/phases.js";

test("free-volume parametrisation satisfies stable roots and Maxwell area", () => {
  const slope=(t,v)=>-24*t/(3*v-1)**2+6/v**3;
  let previous=1;
  for(const r of [1+24*Math.sqrt(Number.EPSILON),1.001,1.02,1.5,5/3,2,5,10,100,1e4,1e8,1e15,1e50,1e150,1e300,Number.MAX_VALUE]) {
    const {temp,p,liquid:l,vapour:g}=coexistenceByRatio(r);
    assert.ok(temp>0 && temp<previous && p>0 && p<1);
    previous=temp;
    assert.ok(1/3<l && l<1 && g>1 && Number.isFinite(g));
    assert.ok(Math.abs((3*g-1)/r/(3*l-1) - 1)<5e-13);
    assert.ok(Math.abs(pressure(temp,l)-p)<2e-11);
    assert.ok(Math.abs(pressure(temp,g)/p-1)<1e-12);
    // Multiply the gas slope by g² to avoid underflow.
    assert.ok(slope(temp,l)<0 && -24*temp/(3-1/g)**2+6/g<0);
    const area=8*temp/3*(Math.log(3*g-1)-Math.log(3*l-1))+3*(1/g-1/l)-p*(g-l);
    assert.ok(Math.abs(area)<1e-11);
  }
});

test("ratio and temperature parametrisations agree on the lab range", () => {
  for (const t of [.8,.85,.9,.98,.9999,.99999999]) {
    const {liquid:l,vapour:g,p}=coexistence(t);
    const v=coexistenceByRatio((3*g-1)/(3*l-1));
    for(const [a,b] of [[v.temp,t],[v.p,p],[v.liquid,l],[v.vapour,g]])
      assert.ok(Math.abs(a-b)<3e-12, a+" versus "+b);
  }
  assert.deepEqual(coexistenceByRatio(1),{temp:1,p:1,liquid:1,vapour:1});
  for(const r of [.99,1+Number.EPSILON,1+2*Number.EPSILON,1+1e-13,1+23*Math.sqrt(Number.EPSILON),Infinity,NaN]) assert.throws(()=>coexistenceByRatio(r),RangeError);
});
