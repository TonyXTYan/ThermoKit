import test from "node:test";
import assert from "node:assert/strict";
import { Album, pieces, blurred, engineIn, moments, places, whole } from "../labs/blur.js";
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
  assert.ok(some.length>=10 && some.every(at => at<=places/4 && at>=.7*places/4-1));
  for (const by of [.5,1,2,3.9]) assert.ok(moments(1,by).length<=whole+1 && moments(1,by).length>18,String(by));
  // More than a turn is all of it, in places that do not depend on the moment.
  assert.deepEqual(moments(1,9),moments(3.3,4));
  // The six spokes then fill the circle evenly, closer together than a spoke is wide.
  const angles = [...new Set(moments(0,9).flatMap(at => [0,1,2,3,4,5].map(i => Math.round(1e6*((360*at/places+60*i)%360)))))].sort((a,b) => a-b);
  assert.equal(angles.length,6*whole);
  assert.ok(Math.max(...angles.map((a,i) => i ? a-angles[i-1] : 0))<1.7e6);
});

test("every engine blurs its moving parts and keeps the rest", () => {
  for (const [drive,stage] of [["gamma",gammaStage],["pancake",pancakeStage],["syringes",syringeStage]]) {
    const { frame } = new Run(lab,{...lab.opens,drive,push:150}), at = t => stage({...frame,t,gas:frame.path.at(t)}), now = at(1), count = (svg,what) => svg.split(what).length-1;
    const same = engineIn(now).engine;
    assert.equal(blurred(now,[]),now);
    assert.equal(blurred(now,[same,same]),now);
    const album = new Album(), list = moments(0,9), full = blurred(now,album.take("a",list,at,1e9));
    assert.equal(count(full,"<g"),count(full,"</g>"));
    // What each layer counts for adds up to one, in every mean.
    for (const group of full.match(/isolation:isolate">(?:<g opacity="[\d.]+" style="mix-blend-mode:plus-lighter">(?:(?!<\/?g)[^])*<\/g>)+<\/g>/g)) {
      const sum = [...group.matchAll(/opacity="([\d.]+)" style="mix/g)].reduce((all,[,share]) => all+Number(share),0);
      assert.ok(Math.abs(sum-1)<1e-3,String(sum));
    }
    // The board, the stands and the glass are not repeated.
    assert.ok(full.length<20*now.length,`${drive} ${full.length/now.length}`);
    for (const text of ["Flywheel",'id="heat-description"',"wheel-handle"]) assert.equal(count(full,text),count(now,text),`${drive} ${text}`);
    // Drawn once, they are there for the next picture.
    let drawn = 0;
    album.take("a",list,t => { ++drawn; return at(t); },1e9);
    assert.equal(drawn,0);
    album.take("b",list,t => { ++drawn; return at(t); },0);
    assert.ok(drawn>=2 && drawn<whole);
  }
  assert.equal(blurred("<g></g>",[]),"<g></g>");
});
