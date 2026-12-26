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
