import test from "node:test";
import assert from "node:assert/strict";
import { pieces, tree, text, apart } from "../labs/patch.js";
import { Album, blurred as blend, smear, quarters, track, moments, places, whole } from "../labs/blur.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { gammaStage } from "../labs/gamma.js";
import { pancakeStage } from "../labs/pancake.js";
import { annotate } from "../labs/annotate.js";
import { syringeStage } from "../labs/syringes.js";

const blurred = (now, then) => text(blend(tree(now),then));
const lab = labs.find(d => d.name==="stirling");

test("the parts of a picture come out whole", () => {
  assert.deepEqual(pieces('<g a="1"><path d="M0 0"/><g><text>a</text></g></g> <circle r="2"/><g></g>'),['<g a="1"><path d="M0 0"/><g><text>a</text></g></g>','<circle r="2"/>','<g></g>']);
});

test("the shutter sees the way that the engine came", () => {
  assert.deepEqual(moments(1,.01),[]);
  const some = moments(1,.3);
  assert.ok(some.length>=5 && some.every(at => at<=places/4+1 && at>=.7*places/4-1));
  for (const by of [.5,1,2,3.9]) assert.ok(moments(1,by).length<=whole+1 && moments(1,by).length>=10,String(by));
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
    const same = tree(now);
    assert.equal(blurred(now,[]).replace(/\s+/g,""),`<g>${now}</g>`.replace(/\s+/g,""));
    assert.equal(blurred(now,[same,same]).replace(/\s+/g,""),`<g>${now}</g>`.replace(/\s+/g,""));
    const album = new Album(), list = moments(0,9), full = blurred(now,album.take("a",list,at,1e9));
    assert.equal(count(full,"<g"),count(full,"</g>"));
    // What each layer counts for adds up to one, in every mean.
    for (const group of full.match(/isolation:isolate">(?:<g opacity="[\d.]+" style="mix-blend-mode:plus-lighter">(?:(?!<\/?g)[^])*<\/g>)+<\/g>/g)) {
      const sum = [...group.matchAll(/opacity="([\d.]+)" style="mix/g)].reduce((all,[,share]) => all+Number(share),0);
      assert.ok(Math.abs(sum-1)<1e-3,String(sum));
    }
    // The board, the stands and the glass are not repeated.
    assert.ok(full.length<24*now.length,`${drive} ${full.length/now.length}`);
    for (const text of ["Flywheel",'id="heat-description"',"wheel-handle"]) assert.equal(count(full,text),count(now,text),`${drive} ${text}`);
    // Drawn once, they are there for the next picture.
    let drawn = 0;
    album.take("a",list,t => { ++drawn; return at(t); },1e9);
    assert.equal(drawn,0);
    album.take("b",list,t => { ++drawn; return at(t); },0);
    assert.ok(drawn>=2 && drawn<whole);
  }
  assert.equal(blurred("<g></g>",[]),"<g><g></g></g>");
});

test("writing stays sharp while the lines to it blur", () => {
  for (const [drive,stage] of [["gamma",gammaStage],["pancake",pancakeStage],["syringes",syringeStage]]) {
    const { frame } = new Run(lab,{...lab.opens,drive,push:150}), at = t => {
      let points, place;
      const then = {...frame,t,leg:Math.min(3,Math.floor(t)),gas:frame.path.at(t),report:(p,to) => { points = p; place = to; }};
      return annotate(stage(then),"stirling",then,"parts,volumes,energy",points,place);
    };
    const words = svg => svg.match(/<text[^]*?<\/text>/g), now = at(1), full = blurred(now,new Album().take("a",moments(0,9),at,1e9));
    assert.deepEqual(words(full),words(now),drive);
    const notes = full.slice(full.indexOf("corner-notes"));
    assert.ok(notes.includes("blurred"),drive);
    assert.ok((notes.match(/stroke-dasharray="3 4"/g) ?? []).length>=whole,drive);
  }
});

test("the plots blur what moves, and count each quarter", () => {
  const { frame } = new Run(lab,{...lab.opens,drive:"syringes",push:150}), during = moments(0,9).map(at => 4*at/places);
  const share = quarters(during);
  assert.ok(Math.abs(share.reduce((a,b) => a+b)-1)<1e-12 && share.every(s => s===.25));
  assert.deepEqual(quarters([.1,.5]),[1,0,0,0]);
  for (const physics of ["ideal","real"]) for (const plot of ["pv","ts","potential","strokes",...(physics==="ideal" ? ["flywheel"] : [])]) {
    const { frame } = new Run(lab,{...lab.opens,physics,push:150}), sharp = lab.pictures.chart({...frame,potential:"f"},plot), soft = lab.pictures.chart({...frame,potential:"f",during},plot);
    assert.ok(!sharp.includes("plus-lighter") && soft.includes("plus-lighter"),`${physics} ${plot}`);
    assert.ok(!/NaN|undefined/.test(soft),`${physics} ${plot}`);
    assert.equal(lab.pictures.chart({...frame,potential:"f",during:[]},plot),sharp);
    assert.ok(soft.length<sharp.length+6e4,`${physics} ${plot} ${soft.length-sharp.length}`);
  }
  assert.equal(smear(t => `<path d="M${t}"/>`,1,[]),'<path d="M1"/>');
  assert.match(track(during),/^linear-gradient\(to right,color-mix\(in srgb,var\(--soft\) 100%/);
});

test("a picture comes apart into its drawing and its writing", () => {
  const svg = '<g a="1"><path d="M0 0"/><text>a</text><g b="2"><circle r="1"/></g></g><text>b<tspan>c</tspan></text>', it = tree(svg);
  assert.equal(text(it),`<g>${svg}</g>`);
  const [plain,said] = apart(it);
  assert.equal(text(plain),'<g><g a="1"><path d="M0 0"/><g b="2"><circle r="1"/></g></g></g>');
  assert.equal(text(said),'<g><g a="1"><text>a</text></g><text>b<tspan>c</tspan></text></g>');
  // What has no writing in it stays the same object, so that nobody has to compare it.
  assert.equal(plain.inside[0].inside[1],it.inside[0].inside[2]);
});

test("the means of the same moments are made once", () => {
  const { frame } = new Run(lab,{...lab.opens,push:150}), at = t => syringeStage({...frame,t,gas:frame.path.at(t)}), then = new Album().take("a",moments(0,9),at,1e9);
  const shapes = node => node.inside ? node.inside.flatMap(shapes) : node.svg.includes("blurred") ? [node] : [];
  const one = shapes(blend(tree(at(1)),then,"x")), two = shapes(blend(tree(at(2)),then,"x")), other = shapes(blend(tree(at(2)),then,"y"));
  assert.ok(one.length>5 && one.every((it,i) => it===two[i]));
  assert.ok(one.every((it,i) => it!==other[i] && it.svg===other[i].svg));
});
