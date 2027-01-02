import test from "node:test";
import assert from "node:assert/strict";
import { pieces, blurred, moments } from "../labs/blur.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { gammaStage } from "../labs/gamma.js";
import { pancakeStage } from "../labs/pancake.js";
import { syringeStage } from "../labs/syringes.js";

const lab = labs.find(d => d.name==="stirling");

test("the parts of a picture come out whole", () => {
  assert.deepEqual(pieces('<g a="1"><path d="M0 0"/><g><text>a</text></g></g> <circle r="2"/><g></g>'),['<g a="1"><path d="M0 0"/><g><text>a</text></g></g>','<circle r="2"/>','<g></g>']);
});

test("the shutter sees the way that the engine came", () => {
  assert.deepEqual(moments(1,.01),[]);
  const some = moments(1,.3);
  assert.ok(some.length>=3 && some.every(at => at<1 && at>.7-1e-9));
  assert.ok(moments(1,2).length<10);
  // More than a turn is all of it, in places that do not depend on the moment.
  assert.deepEqual(moments(1,9),moments(3.3,4));
  assert.equal(moments(0,9).length,10);
});

test("every engine blurs its moving parts and keeps the rest", () => {
  for (const [drive,stage] of [["gamma",gammaStage],["pancake",pancakeStage],["syringes",syringeStage]]) {
    const { frame } = new Run(lab,{...lab.opens,drive,push:150}), at = t => stage({...frame,t,gas:frame.path.at(t)}), now = at(1);
    assert.equal(blurred(now,[]),now);
    assert.equal(blurred(now,[now,now]).replace(/\s+/g,""),now.replace(/\s+/g,""));
    const some = blurred(now,[at(.9),at(.8),at(.7)]);
    const count = (svg,what) => svg.split(what).length-1;
    assert.ok(count(some,"plus-lighter")>=8 && some.length<4*now.length,drive);
    assert.equal(count(some,"<g")-count(now,"<g")>0,true);
    assert.equal(count(some,"<g"),count(some,"</g>"));
    // The labels are there once, and the wheel can be taken hold of in one place.
    for (const text of ["Flywheel",'id="heat-description"']) assert.equal(count(some,text),count(now,text),`${drive} ${text}`);
    assert.match(some,/opacity="0.2500"/);
  }
  assert.equal(blurred("<g></g>",["<g></g>"]),"<g></g>");
});
