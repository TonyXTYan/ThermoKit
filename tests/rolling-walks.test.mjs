import { test } from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../labs/kit/define.js";
import { randomFrom, Run } from "../labs/kit/run.js";
import { brownian } from "../labs/brownian.js";
import { mixing } from "../labs/mixing.js";
import { places } from "../js/mixing.js";

const simulate = (lab,random=randomFrom(39),params={}) => lab.simulate({...defaults(lab),...params},{random});
const close = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<tol,a+" vs "+b);

test("absolute samples outlive several six-unit windows without changing the finite Run", () => {
  for (const lab of [brownian,mixing]) {
    const run = new Run(lab,{},{seed:39}), walk = simulate(lab), jump = simulate(lab);
    run.advance(18);
    assert.equal(run.t,6);
    walk.advance(6);
    assert.deepEqual(walk.frame(),run.frame);
    for (let i=0;i<600;i++) walk.advance(.02);
    jump.advance(18);
    const frame = walk.frame();
    assert.deepEqual(frame,jump.frame());
    assert.equal(frame.trace.length,301);
    frame.trace.forEach((p,i)=>assert.equal(p.time ?? p.t,(600+i)/50));
    assert.notDeepEqual(frame.trace,run.frame.trace);
  }
});

test("Brownian displacement still counts every increment from release", () => {
  // A fixed Box–Muller pair makes each increment exactly one standard deviation along x.
  let draws = 0;
  const walk = simulate(brownian,()=>draws++%2 ? 0 : -Math.expm1(-.5));
  walk.advance(24.015);
  const {D,xy,msd,time,theory,tracers} = walk.frame();
  assert.equal(time,24);
  assert.equal(draws,2*tracers*1200);
  close(xy[0],1200*Math.sqrt(2*D*.02));
  assert.equal(xy[1],0);
  close(msd,xy[0]**2);
  close(theory,4*D*time);
});

test("mixing retains the original ballistic trajectories and entropy reference", () => {
  // Horizontal motion at 3/4 of a box width per unit, from each chamber's centre.
  const draws = [-Math.expm1(-(.75**2)/2),0,.5,.5];
  let i = 0;
  const box = simulate(mixing,()=>draws[i++%4]);
  box.advance(10_000_000.04);
  const {t,count,la,lb,na,trace,change,ds} = box.frame(), {u,v} = places(box.frame());
  assert.equal(i,count*4);
  assert.equal(trace.length,301);
  assert.equal(trace.at(-1).t,t);
  for (let k=0;k<count;k++) {
    const unfolded = ((k<na ? .25:.75)+t*.75)%2;
    close(u[k],Math.min(unfolded,2-unfolded));
    close(v[k],.5);
  }
  assert.equal(la+lb,u.filter(p=>p<.5).length);
  close(ds,count*Math.log(2));
  close(change,0);
});

test("compact checkpoints restore one sample and resume with the external random stream", () => {
  for (const lab of [brownian,mixing]) {
    const random = randomFrom(39), copy = randomFrom(39);
    let draws = 0, replayed = 0;
    const walk = simulate(lab,()=>{draws++; return random();});
    walk.advance(13.125);
    const before = walk.frame(), data = JSON.parse(JSON.stringify(walk.save()));
    assert.ok(!("trace" in data));
    const restored = simulate(lab,()=>{replayed++; return copy();},lab===brownian ? {zoom:"3"} : {});
    for (;replayed<draws;replayed++) copy();
    assert.equal(restored.load(data),true);
    const single = {...before,trace:before.trace.slice(-1)};
    assert.deepEqual(restored.frame(),single);
    const bad = [null, {}, {...data,t:"13"}, {...data,t:-1}, {...data,t:1e100}];
    if (lab===brownian) bad.push({...data,xy:[]},{...data,t:0},{...data,xy:data.xy.map(()=>null)});
    for (const value of bad) assert.equal(restored.load(value),false);
    assert.deepEqual(restored.frame(),single);
    restored.advance(6.875);
    walk.advance(6.875);
    assert.deepEqual(restored.frame(),walk.frame());
  }
});

const measured = svg => svg.match(/<path d="M([^"]+)" fill="none" stroke="var\(--accent\)"/)[1]
  .split("L").map(point=>point.split(" ").map(Number));

test("time plots keep their scale while scrubbing and omit expired points", () => {
  for (const [lab,key] of [[brownian,"msd"],[mixing,"occupancy"]]) {
    const walk = simulate(lab);
    walk.advance(120);
    const frame = walk.frame();
    for (const [window,length,end] of [[undefined,301,489],[[117,123],151,284]]) {
      const svg = lab.pictures.chart({...frame,window},key);
      const points = measured(svg);
      assert.equal(points.length,length);
      assert.equal(points[0][0],79);
      assert.equal(points.at(-1)[0],end);
      assert.ok(points.every(([,y])=>40<=y && y<=258));
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    }
  }
});

test("the occupancy endpoint follows particles between recorded samples", () => {
  const box = simulate(mixing,randomFrom(42));
  box.advance(6.013);
  const frame = box.frame(), {la,lb,na,nb,trace} = frame;
  assert.notEqual(trace.at(-1).la,la);
  const svg = mixing.pictures.chart({...frame,window:[0,6]},"occupancy");
  const dots = [...svg.matchAll(/<circle cx="489" cy="([^"]+)"/g)];
  assert.equal(measured(svg).length,301);
  close(measured(svg).at(-1)[1],258-218*la/na,.006);
  close(dots[0][1],258-218*la/na,.006);
  close(dots[1][1],258-218*lb/nb,.006);
});

test("a spreading cloud keeps its full cumulative distribution and calibrated moving field", () => {
  const walk = simulate(brownian);
  walk.advance(120);
  const frame = walk.frame();
  const cdf = measured(brownian.pictures.chart(frame,"radius"));
  assert.equal(cdf.length,2*frame.tracers+2);
  assert.deepEqual(cdf.at(-1),[489,40]);
  for (const zoom of ["1","1.5","3"]) {
    const stage = brownian.pictures.stage({...frame,params:{zoom}});
    const circles = [...stage.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)];
    const [,x,y] = circles.at(-1), [,cx,cy,r] = circles.at(-3);
    assert.ok(x>15 && x<495 && y>37 && y<269);
    close(x-cx,20*zoom*frame.xy[0],.011);
    close(cy-y,20*zoom*frame.xy[1],.011);
    close(r,20*zoom*Math.sqrt(frame.theory),.006);
  }
});
