// The mixing lab in Rust and in JavaScript. Every comparison is exact.
import test from "node:test";
import assert from "node:assert/strict";
import { discs } from "../js/discs.js";
import { flight, see } from "../js/flight.js";
import { lensFor, layers, area } from "../labs/box.js";
import { cameraState } from "../labs/space.js";
import { frameMeter } from "../labs/meter.js";
import { expansion } from "../js/mixing.js";
import { mixing } from "../labs/mixing.js";
import { galleryRun } from "../labs/recording.js";
import { randomFrom } from "../labs/kit/run.js";

test("free flight gives the same counts and pixels in Rust and JavaScript", () => {
  const random = randomFrom(12), count = 20001, na = 7000, column = f => Float64Array.from({length:count},f);
  const start = {u0:column(random),v0:column(random),du:column(()=>6*random()-3),dv:column(()=>6*random()-3)};
  // Put some particles exactly on the walls and on the boundary.
  start.u0.set([0,1,.35,.35]); start.du.set([0,0,0,-0]); start.v0.set([1,0]); start.dv.set([0,0]);
  const js = flight(start,na,"js"), rust = flight(start,na,"rust");
  assert.deepEqual([js.engine,rust.engine],["JavaScript","Rust"]);
  for (const t of [0,.37,12.5,98765.4321]) {
    assert.deepEqual(js.left(t,.35),rust.left(t,.35));
    const [a,b] = js.cloud(t,211,97), [c,d] = rust.cloud(t,211,97);
    assert.deepEqual([a,b],[c.slice(),d.slice()]);
    assert.equal(a.reduce((x,y)=>x+y),na);
  }
  rust.use("js");
  assert.equal(rust.engine,"JavaScript");
});

test("discs follow the same collisions in Rust and JavaScript", () => {
  for (const [count,na,cut,well] of [[10,2,.2,0],[120,60,.5,0],[120,120,.2,1],[200,160,.8,.4],[1500,750,.5,0],[500,500,.5,1]]) {
    const js = discs({count,na,cut,well},randomFrom(count),"js"), rust = discs({count,na,cut,well},randomFrom(count),"rust");
    assert.deepEqual([js.engine,rust.engine],["JavaScript","Rust"]);
    for (const t of [0,.1,.77]) {
      js.run(t); rust.run(t);
      assert.deepEqual(js.save(),rust.save());
      assert.deepEqual(js.places(t),rust.places(t));
      assert.deepEqual(js.left(t,cut),rust.left(t,cut));
      assert.equal(js.warming,rust.warming);
    }
  }
});

test("spheres follow the same collisions in Rust and JavaScript", () => {
  for (const [count,na,cut,well] of [[10,2,.2,0],[150,75,.5,0],[150,150,.2,.5],[400,300,.75,.3]]) {
    const js = discs({count,na,cut,well,dims:3},randomFrom(count),"js"), rust = discs({count,na,cut,well,dims:3},randomFrom(count),"rust");
    for (const t of [0,.1,.77]) {
      js.run(t); rust.run(t);
      assert.deepEqual(js.save(),rust.save());
      assert.deepEqual(js.places(t),rust.places(t));
      assert.equal(js.warming,rust.warming);
    }
    // Hand the gas from one engine to the other.
    js.use("rust",.77); rust.use("js",.77);
    assert.deepEqual([js.engine,rust.engine],["Rust","JavaScript"]);
    js.run(1.3); rust.run(1.3);
    assert.deepEqual(js.save(),rust.save());
  }
});

test("the turned box stays in its area and is drawn alike by Rust and JavaScript", () => {
  const random = randomFrom(3), count = 20000, column = f => Float64Array.from({length:count},f), speed = () => 6*random()-3;
  const start = {u0:column(random),v0:column(random),du:column(speed),dv:column(speed),w0:column(random),dw:column(speed)};
  const js = flight(start,9000,"js"), rust = flight(start,9000,"rust");
  for (const perspective of [false,true]) for (const [yaw,pitch] of [[0,0],[75,20],[-130,-60],[180,50]]) {
    const {lens} = lensFor(cameraState(yaw,pitch,perspective));
    const at = js.places(1.7), {order,near} = layers(lens,at);
    assert.equal(new Set(order).size,count);
    for (let k=1;k<count;k++) assert.ok(near[order[k]]>=near[order[k-1]]-1/1024);
    for (let i=0;i<count;i++) {
      const [x,y,k] = see(lens,at.u[i],at.v[i],at.w[i]);
      assert.ok(x>=area.x && x<=area.x+area.w && y>=area.y && y<=area.y+area.h && k>0);
    }
    lens[0] -= area.x; lens[1] -= area.y;
    const a = js.cloud(1.7,area.w,area.h,lens), b = rust.cloud(1.7,area.w,area.h,lens);
    assert.deepEqual(a,b.map(x=>x.slice()));
    assert.equal(a[0].reduce((x,y)=>x+y)+a[1].reduce((x,y)=>x+y),count);
  }
});

test("the meter tells the rate of the screen from the rate of the lab", () => {
  const element = {hidden:false,textContent:""}, meter = frameMeter(element);
  // A screen at 120 Hz, a picture at every second refresh.
  for (let k=0;k<300;k++) {
    meter.refresh(1000+k*1000/120,true);
    if (k%2) meter.picture(1,2);
  }
  assert.match(element.textContent,/^Screen 120 Hz · (59|60|61) fps · moving 1.0 ms · drawing 2.0 ms$/);
});

test("changing the computation in mid-flight leaves the trajectory as it was", () => {
  for (const given of [{count:900},{dim:"3",count:700},{dim:"3",collide:"on",attract:.4,count:60},{collide:"on",attract:.6,count:90}]) {
    const [steady,changed] = ["js","rust"].map(compute=>galleryRun(mixing,{...given,compute},{seed:5}));
    const same = () => {
      const [a,b] = [steady,changed].map(run=>({...run.frame,engine:""}));
      assert.deepEqual(a,b);
    };
    for (const [by,compute] of [[.61,"js"],[1.013,"auto"],[5.2,"gpu"],[.4,"js"],[.33,"rust"]]) {
      steady.advance(by); changed.advance(by);
      same();
      assert.equal(changed.set({compute}),"kept");
      assert.equal(changed.frame.engine,compute==="js" ? "JavaScript" : "Rust");
      same();
    }
    steady.seek(4); changed.seek(4);
    same();
  }
});

test("without WebAssembly the lab still runs, in JavaScript", async () => {
  const {Instance} = WebAssembly;
  WebAssembly.Instance = class { constructor() { throw new Error("blocked"); } };
  try {
    for (const collide of ["off","on"]) {
      const gas = expansion({mode:"distinct",count:40,left:50,collide},{random:randomFrom(2)});
      gas.advance(.3);
      assert.equal(gas.frame().engine,"JavaScript");
    }
  } finally { WebAssembly.Instance = Instance; }
});
