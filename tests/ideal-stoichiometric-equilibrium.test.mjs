import test from 'node:test';
import assert from 'node:assert/strict';
import {idealStoichiometricState as state,solveIdealStoichiometricEquilibrium as solve} from '../js/ideal-stoichiometric-equilibrium.js';
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('one-to-one closed form, balance, pure endpoints and exact symmetry',()=>{
 const c={m:1,n:1,conserved:4,kT:2,muA0OverKT:Math.log(2),muB0OverKT:0};
 const r=solve(c,-Infinity);near(r.equilibrium.xB,2/3);near(r.extentChange,8/3);near(r.freeEnergyDecrease,8*Math.log(3));assert.equal(r.direction,'forward');assert.equal(r.initial.direction,'forward');
 const q=solve(c,Infinity);near(q.extentChange,-4/3);near(q.freeEnergyDecrease,8*Math.log(1.5));assert.equal(q.direction,'reverse');assert.equal(q.initial.direction,'reverse');
 const z=solve({m:3,n:3,muA0OverKT:7,muB0OverKT:7});assert.equal(z.freeEnergyDecrease,0);assert.equal(z.extentChange,0);assert.equal(z.direction,'equilibrium');
});
test('unequal stoichiometry conserved and stable curvature with parent mapping',()=>{
 for(const m of [1,2,3,4])for(const n of [1,2,3,4]){
  const c={m,n,conserved:5,muA0OverKT:4,muB0OverKT:-3,kT:2},r=solve(c,-.3),z=r.equilibrium;
  near(n*z.amountA+m*z.amountB,5);assert.ok(z.gibbsCurvatureExtentOverKT>0);assert.ok(z.deltaDerivativeLogitOverKT>=Math.min(m,n)-1e-15);assert.ok(Math.abs(r.rootResidualOverKT)<1e-12);assert.equal(z.affinityDerivativeLogitOverKT,-z.deltaDerivativeLogitOverKT);
  near(z.parentMixture.N,z.totalAmount);assert.ok(r.freeEnergyDecrease>=0);
  near((z.amountB-r.initial.amountB)/n,r.extentChange,1e-10);
 }
});
test('extreme minority, parent swaps and tiny positive gap',()=>{
 const r=solve({m:4,n:1,muA0OverKT:-20,muB0OverKT:20},-80);assert.ok(r.equilibrium.xB>0);assert.ok(r.equilibrium.parentSwapped);near(r.equilibrium.logB,-100,1e-12);
 const s=state({},100);assert.ok(s.xA>0&&s.xB===1);assert.equal(s.parentSwapped,false);near(s.parentMixture.x,s.xA);
 const t=solve({},1e-12);assert.ok(t.freeEnergyDecrease>0);near(t.freeEnergyDecrease,1.25e-25,1e-10);
 const u=solve({muA0OverKT:1,muB0OverKT:0},1+Number.EPSILON);assert.ok(u.freeEnergyDecrease>0&&u.extentChange<0);assert.equal(u.direction,'reverse');
 const v=solve({muA0OverKT:1e-200,muB0OverKT:0},0);assert.equal(v.equilibrium.logitBOverA,1e-200);assert.equal(v.freeEnergyDecrease,null);assert.ok(v.extentChange>0);
 const w=solve({conserved:1e9,kT:1e20,muA0OverKT:1e-170},0);assert.ok(w.freeEnergyDecrease>0);assert.ok(Math.abs(w.freeEnergyDecrease-1.25e-312)<5e-324);
});
test('invalid bounds and finite logit guard',()=>{
 assert.throws(()=>solve({m:0}));assert.throws(()=>solve({muA0OverKT:21}));assert.throws(()=>state({},401));assert.throws(()=>state({},NaN));
});
import {readFileSync} from 'node:fs';
test('independent 520-digit stationary points, activities, convexity and energy gap',()=>{
 const rows=readFileSync(new URL('../oracle/ideal-stoichiometric-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const line of rows){
  const [m,n,conserved,kT,muA0OverKT,muB0OverKT,z,root,x,y,A,B,extent,gap,d,deriv,curv]=line.split(',').map(v=>v==='inf'?Infinity:v==='-inf'?-Infinity:Number(v));
  const r=solve({m,n,conserved,kT,muA0OverKT,muB0OverKT},z),e=r.equilibrium;
  assert.ok(Math.abs(e.logitBOverA-root)<=1e-12*Math.max(1,Math.abs(root)),line);
  for(const [a,b] of [[e.xA,x],[e.xB,y],[e.amountA,A],[e.amountB,B]])near(a,b,1e-11);
  if(r.extentChange!==null)assert.ok(Math.abs(r.extentChange-extent)<=Math.max(2*Number.MIN_VALUE,1e-6*Math.max(Math.abs(extent),Math.abs(r.extentChange))),line);
  if(r.freeEnergyDecrease!==null)assert.ok(Math.abs(r.freeEnergyDecrease-gap)<=Math.max(2*Number.MIN_VALUE,1e-6*Math.max(Math.abs(gap),Math.abs(r.freeEnergyDecrease))),line);
  if(r.initial.deltaOverKT!==null)near(r.initial.deltaOverKT,d,1e-6);
  if(Number.isFinite(z)){near(r.initial.deltaDerivativeLogitOverKT,deriv);near(r.initial.affinityDerivativeLogitOverKT,-deriv);near(r.initial.gibbsCurvatureExtentOverKT,curv,1e-11);}
 }
});
