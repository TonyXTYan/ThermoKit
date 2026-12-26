import assert from "node:assert/strict";
import { test } from "node:test";
import { contact } from "../js/contact.js";
import { contactStage, flightStep } from "../labs/contact.js";
import { cameraState } from "../labs/space.js";

function render(settings,t,options={}) {
  return contactStage({gas:contact(settings,t),t,path:{states:[contact(settings)]},...options});
}

const labels = svg => [...svg.matchAll(/<text [^>]*>([^<]+)<\/text>/g)].map(m=>m[1]);

test("both cells keep opposite signed heat totals when net flow stops", () => {
  for (const dim of [2,3]) {
    const read = (t,settings={}) => labels(render({dim,...settings},t)).filter(label=>label.startsWith("Heat "));
    assert.deepEqual(read(0),["Heat 0.000 kJ","Heat 0.000 kJ"]);
    assert.deepEqual(read(1,{ta:300,tb:300}),read(0));
    const amount = dim===2 ? "1.663" : "2.494";
    assert.deepEqual(read(1),["Heat out −"+amount+" kJ","Heat in +"+amount+" kJ"]);
    assert.deepEqual(read(1,{ta:300,tb:600}),read(1).reverse());
    assert.match(render({dim},1),/No net heat/);
    const partial = read(.5);
    assert.equal(partial[0].split("−")[1],partial[1].split("+")[1]);
    assert.notDeepEqual(partial,read(1));
    assert.match(read(.001,{ta:305,tb:300})[0],/^Heat out −0\.0[1-9]\d J$/);
  }
});

test("each gas shows its signed entropy change and the two readings recover the total", () => {
  for (const dim of [2,3]) {
    const read = (t,settings={}) => labels(render({dim,...settings},t)).filter(label=>label.startsWith("ΔS "));
    assert.deepEqual(read(0),["ΔS 0.000 J/K","ΔS 0.000 J/K"]);
    assert.deepEqual(read(1,{ta:400,tb:400}),read(0));
    for (const settings of [{ta:600,tb:300},{ta:300,tb:600}]) for (const t of [.5,1]) {
      const {dsa,dsb,ds} = contact({dim,...settings},t);
      const changes = read(t,settings);
      assert.deepEqual(changes,[dsa,dsb].map(x=>"ΔS "+(x<0 ? "−" : "+")+Math.abs(x).toFixed(3)+" J/K"));
      const [a,b] = changes.map(label=>Number(label.split(" ")[1].replace("−","-")));
      // Each cell rounds independently to the nearest 0.001 J/K.
      assert.ok(a+b>0 && Math.abs(a+b-ds)<=.001);
    }
    const close = read(.001,{ta:900,tb:895,na:.5,nb:.5});
    const [loss,gain] = close.map(label=>Number(label.split(" ")[1].slice(1)));
    assert.ok(gain>loss && loss>0);
    // A small transfer must not appear as a signed zero.
    const tiny = read(.001,{ta:305,tb:300});
    assert.match(tiny[0],/^ΔS −0\.000\d*[1-9]\d* J\/K$/);
    assert.match(tiny[1],/^ΔS \+0\.000\d*[1-9]\d* J\/K$/);
  }
});

test("a planar cell stays square and the velocity scale uses the physical dimension", () => {
  const plane = render({dim:2},.5);
  assert.equal(plane,render({dim:2},.5,{depth:true,camera:cameraState(70,35,true)}));
  assert.doesNotMatch(plane,/stroke-dasharray/);
  assert.match(render({dim:3},.5),/stroke-dasharray/);
  // For fixed T and particle mass, every active velocity component
  // has the same variance, even though the total RMS speeds differ.
  for (const key of ["va","vb"]) {
    const speed = dim => contact({dim},.5)[key];
    assert.ok(Math.abs(flightStep(speed(2),1,2) - flightStep(speed(3),1,3)) < 1e-14);
  }
});
