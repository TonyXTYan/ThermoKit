// The mixing lab in Rust and in JavaScript. Every comparison is exact.
import test from "node:test";
import assert from "node:assert/strict";
import { discs } from "../js/discs.js";
import { flight } from "../js/flight.js";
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

test("changing the computation in mid-flight leaves the trajectory as it was", () => {
  for (const given of [{count:900},{collide:"on",attract:.6,count:90}]) {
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
