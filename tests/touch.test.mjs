// Particles of the mixing lab that somebody heats, cools or moves.
import test from "node:test";
import assert from "node:assert/strict";
import { mixing } from "../labs/mixing.js";
import { under, step } from "../labs/brush.js";
import { lensFor } from "../labs/box.js";
import { cameraState } from "../labs/space.js";
import { galleryRun } from "../labs/recording.js";
import { places } from "../js/mixing.js";
import { see } from "../js/flight.js";
import { factor, fastest, slowest } from "../js/touch.js";

const close = (a,b,tol=1e-9) => assert.ok(Math.abs(a-b)<=tol,a+" vs "+b);
const kinds = [{count:60},{count:60,dim:"3"},{count:60,collide:"on"},{count:60,collide:"on",attract:.8},{count:60,dim:"3",collide:"on",attract:.4,size:1.4}];
const touch = (run,change) => { assert.equal(run.recording.touch(change),true); run.seek(run.t); };
const all = run => Array.from({length:run.params.count},(_,i)=>i);

test("heating and cooling add the energy that the lab says, and leave every particle in place", () => {
  for (const given of kinds) {
    const run = galleryRun(mixing,given,{seed:2}), dims = +run.params.dim;
    run.seek(.73);
    const before = places(run.frame), {la,lb,warming} = run.frame;
    touch(run,{who:all(run),by:1.1});
    const after = places(run.frame), f = run.frame;
    for (const k of ["u","v","w"]) if (before[k]) before[k].forEach((p,i)=>close(p,after[k][i],1e-12));
    assert.deepEqual([f.la,f.lb,f.touched],[la,lb,true]);
    // Speeds grow by 1.1, so the energy of motion grows by 1.21. Warming is a share of its first value.
    close((1+f.warming)/(1+warming),1.21,1e-3);
    const first = f.added/((f.warming-warming)*dims/2*60);
    assert.ok(first>.6 && first<1.5);
    touch(run,{who:all(run),by:1/1.1});
    close(run.frame.added,0,1e-9);
    close(run.frame.warming,warming,1e-9);
  }
  assert.equal(factor(2,fastest),1);
  assert.equal(factor(.5,slowest),1);
  close(factor(100,1)*1,fastest);
  assert.equal(factor(1.1,0,0),1);
});

test("free particles go on straight from where they are put", () => {
  const run = galleryRun(mixing,{count:40,dim:"3"},{seed:7});
  run.seek(3.3);
  const speed = run.frame.start.du.map(Math.abs);
  const who = [3,4,21], to = {u:[.1,.2,.3],v:[.9,.8,.7],w:[.5,0,1]};
  const old = places(run.frame);
  touch(run,{who,to});
  const now = places(run.frame);
  for (const k of ["u","v","w"]) for (let i=0;i<40;i++) close(now[k][i],who.includes(i) ? to[k][who.indexOf(i)] : old[k][i],1e-12);
  run.frame.start.du.forEach((v,i)=>close(Math.abs(v),speed[i],1e-12));
  close(run.frame.added,0);
});

test("solid particles never overlap when they are pushed, and the work done on bonds is counted", () => {
  for (const given of kinds.slice(2)) {
    const run = galleryRun(mixing,given,{seed:4}), dims = +run.params.dim;
    run.seek(.4);
    const at = places(run.frame), who = all(run), n = who.length;
    touch(run,{who,to:{u:Array.from(at.u,u=>Math.max(0,u-.6)),v:Array.from(at.v),...(at.w && {w:Array.from(at.w)})}});
    const clear = () => {
      const {u,v,w} = places(run.frame), d = run.frame.diameter;
      for (let i=0;i<n;i++) for (let j=0;j<i;j++) {
        assert.ok(Math.hypot(u[i]-u[j],(v[i]-v[j])/2,w ? (w[i]-w[j])/2 : 0)>d*(1-1e-9));
      }
    };
    clear();
    assert.ok(run.frame.la+run.frame.lb>n*.7,"a crowd is on the left");
    const {added,warming} = run.frame;
    if (!given.attract) close(added,0,1e-9);
    run.seek(run.t+1);
    clear();
    // Bonds and motion trade energy, and nothing else comes in.
    assert.equal(run.frame.added,added);
    if (!given.attract) close(run.frame.warming,warming,1e-9);
    assert.ok(Number.isFinite(run.frame.change) && dims);
  }
});

test("a closed partition keeps moved particles on their side", () => {
  for (const given of kinds) {
    const run = galleryRun(mixing,{...given,left:40},{seed:3}), at = places(run.frame), who = all(run), {na,x} = run.frame;
    touch(run,{who,to:{u:who.map(()=>.9),v:Array.from(at.v),...(at.w && {w:Array.from(at.w)})}});
    assert.deepEqual([run.frame.la,run.frame.lb],[na,0]);
    places(run.frame).u.forEach((u,i)=>assert.ok(i<na ? u<=x : u>=x));
  }
});

test("a change by hand is the same in Rust and JavaScript, and survives rewinding and sharing", () => {
  for (const given of kinds) {
    const [js,rust] = ["js","rust"].map(compute=>galleryRun(mixing,{...given,compute},{seed:9}));
    for (const run of [js,rust]) {
      run.seek(1.37);
      const at = places(run.frame), who = all(run).filter(i=>at.u[i]>.6);
      touch(run,{who,by:1.3});
      touch(run,{who,to:{u:who.map(i=>at.u[i]-.5),v:who.map(i=>at.v[i]),...(at.w && {w:who.map(i=>at.w[i])})}});
      run.seek(2.5);
    }
    const strip = run => ({...run.frame,engine:"",start:undefined,places:places(run.frame)});
    assert.deepEqual(strip(js),strip(rust));
    const then = strip(rust), {start} = rust.recording;
    close(start,1.36);
    // The readings before the change are still there for the chart.
    assert.ok(rust.frame.trace[0].t<.01 && rust.frame.trace.length>=120);
    rust.seek(0);
    close(rust.t,1.37,.011);
    rust.seek(2.5);
    assert.deepEqual(strip(rust),then);
    const options = new URLSearchParams({t:2.5});
    rust.recording.write(options);
    assert.ok(options.has("edited"));
    const shared = galleryRun(mixing,given,{seed:9});
    shared.recording.open(options);
    shared.advance(.4); rust.advance(.4);
    const [a,b] = [strip(shared),strip(rust)];
    assert.deepEqual([a.places,a.la,a.change,a.added],[b.places,b.la,b.change,b.added]);
    for (const bad of ["{}","[",'{"t":1,"added":0}',options.get("edited").replace("\"t\":2.5","\"t\":-1")]) {
      const other = galleryRun(mixing,given,{seed:9});
      other.recording.open(new URLSearchParams({edited:bad,t:0}));
      assert.equal(other.frame.touched,false);
    }
  }
});

test("the brush finds what shows under it and moves it with the pointer, also in a turned box", () => {
  for (const camera of [undefined,cameraState(0,0,false),cameraState(70,20,false),cameraState(-40,-30,true)]) {
    const run = galleryRun(mixing,{dim:"3",count:500},{seed:1});
    run.seek(1);
    const lens = camera && lensFor(camera).lens, frame = {...run.frame,lens};
    const show = at => i => lens ? see(lens,at.u[i],at.v[i],at.w[i]) : [33+444*at.u[i],45+222*at.v[i]];
    const {who,at} = under(frame,250,150,"large"), before = show(at);
    assert.ok(who.length>5 && who.every(i=>Math.hypot(before(i)[0]-250,before(i)[1]-150)<=70));
    assert.equal(under(frame,250,150,"all").who.length,500);
    assert.ok(under(frame,250,150,"one").who.length<=1);
    const [du,dv,dw] = step(lens,9,-5), i = under(frame,250,150,"all").who.find(i=>[at.u[i],at.v[i],at.w[i]].every(p=>p>.3 && p<.7));
    const moved = {u:at.u.map(p=>p+du),v:at.v.map(p=>p+dv),w:at.w.map(p=>p+dw)}, a = before(i), b = show(moved)(i);
    const scale = camera?.perspective ? a[2] : 1;
    close((b[0]-a[0])/scale,9,1e-6+(camera?.perspective ? .5 : 0));
    close((b[1]-a[1])/scale,-5,1e-6+(camera?.perspective ? .5 : 0));
  }
});
