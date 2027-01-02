import test from "node:test";
import assert from "node:assert/strict";
import { scene, cameraState } from "../labs/space.js";
import { solid, smooth, callouts } from "../labs/solid.js";
import { spatial } from "../labs/spatial.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const names = ["engines","four-stroke","rankine","refrigeration","vortex","brayton","combustion","ramjet","staged-combustion"];
const cameras = [cameraState(0,0,false),cameraState(0,0,true),cameraState(60,-8,true),cameraState(-120,20,true),cameraState(172,-50,false),cameraState(-94,-124,true)];
const draw = (name,params,t,camera,more={}) => { const demo = labs.find(d => d.name===name), run = new Run(demo,params); run.seek(t); const svg = spatial(demo,{...run.frame,params:run.params,depth:true,camera,...more}).svg; run.close(); return svg; };
const points = svg => [...svg.matchAll(/ d="M([^"]+)"/g)].flatMap(([,d]) => d.split(/[MLZ]/)).map(pair => pair.split(" ").map(Number)).filter(p => p.length===2 && p.every(Number.isFinite));

test("a smooth outline passes its points and never goes beyond them", () => {
  const given = [[0,10],[20,10],[40,30],[60,5],[80,6]], line = smooth(given,8);
  for (const [x,y] of given) assert.ok(line.some(([u,v]) => Math.abs(u-x)<1e-9 && Math.abs(v-y)<1e-9));
  for (const [x,y] of line) {
    const i = Math.min(given.length-2,given.findLastIndex(([a]) => a<=x+1e-9)), [lo,hi] = [given[i][1],given[i+1][1]].sort((a,b) => a-b);
    assert.ok(y>=lo-1e-9 && y<=hi+1e-9,x+" "+y);
  }
});

test("a turned body fills the outline of its two circles from every side", () => {
  for (const camera of cameras) for (const axis of [0,1,2]) {
    const c = scene(camera,[0,0,0],700), s = solid(c), svg = s.turned({ at:[0,0,0], axis, outer:[[-50,0],[-50,20],[50,20],[50,0]] });
    const drawn = points(svg), spot = (x,a) => { const p = [0,0,0]; p[axis] = x; p[(axis+1)%3] = 20*Math.cos(a); p[(axis+2)%3] = 20*Math.sin(a); return c.pt(p); };
    const rims = [-50,50].flatMap(x => Array.from({length:72},(_,i) => spot(x,i*Math.PI/36)));
    for (const k of [0,1]) for (const pick of [Math.min,Math.max]) assert.ok(Math.abs(pick(...drawn.map(p => p[k]))-pick(...rims.map(p => p[k])))<.6);
  }
});

test("a pipe may repeat a point, and has no streaks where nothing flows", () => {
  const s = solid(scene(cameraState(0,0,false),[0,0,0],700));
  const svg = s.pipe([[0,0,0],[0,0,0],[30,0,0],[30,0,40]],{ tone:"red", flow:0 });
  assert.doesNotMatch(svg,/NaN|stroke-dasharray/);
  assert.match(s.pipe([[0,0,0],[30,0,0]],{ tone:"red" }),/stroke-dasharray="3 12"/);
});

test("the names beside a picture keep apart and inside the frame, and their lines do not cross", () => {
  for (const camera of cameras) {
    const c = scene(camera,[0,0,0],700), items = ["Compressor","Burner","Turbine","Nozzle"].map((name,i) => ({ name, point:[i*40-60,i%2*30,0], leg:i, row:i<3 ? "top" : "bottom" }));
    const svg = callouts(c,items,{ active:1 }), boxes = [...svg.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)"/g)].map(m => m.slice(1).map(Number));
    assert.equal(boxes.length,4);
    for (const [x,,w] of boxes) assert.ok(x>=0 && x+w<=510);
    boxes.forEach(([x,y,w],i) => boxes.slice(i+1).forEach(([u,v,h]) => assert.ok(Math.abs(y-v)>20 || x+w<=u+8 || u+h<=x+8)));
  }
});

test("every solid view is finite, has flat tones, whole attributes and its four parts to press", () => {
  for (const name of names) for (const camera of cameras) for (const t of [0,1.5,2.4,3.6,4]) {
    const svg = draw(name,{},t,camera), where = name+" at "+t;
    assert.doesNotMatch(svg,/NaN|Infinity|undefined|null|Gradient|<filter|<image/,where);
    for (const [tag] of svg.matchAll(/<\w+[^>]*>/g)) { const keys = [...tag.matchAll(/\s([\w-]+)="/g)].map(m => m[1]); assert.equal(new Set(keys).size,keys.length,where+" "+tag.slice(0,120)); }
    assert.equal((svg.match(/<g\b/g)??[]).length,(svg.match(/<\/g>/g)??[]).length,where);
    if (!["combustion","engines","four-stroke"].includes(name)) assert.deepEqual([...new Set([...svg.matchAll(/data-leg="(\d)"/g)].map(m => m[1]))].sort(),["0","1","2","3"],where);
  }
});

test("a part named in the flat view is named in the solid one", () => {
  const words = { ramjet:["Diffuser","Burner","Nozzle"], brayton:["Compressor","Combustor","Turbine","Exhaust"], rankine:["Pump","Boiler","Turbine","Condenser","Heat in","Heat out","Work out"],
    refrigeration:["Compressor","Condenser","Valve","Evaporator","Heat in","Heat out"], "staged-combustion":["Pumps","Preburners","Turbines","Main chamber","Nozzle","Fuel","Oxygen"], vortex:["Inlet","Outer swirl","Valve","Cold core"], combustion:["Air","Outlet"], engines:["Flywheel"] };
  for (const [name,list] of Object.entries(words)) for (const camera of cameras.slice(0,3)) { const svg = draw(name,{},1.5,camera); for (const word of list) assert.match(svg,new RegExp(">"+word),name+" "+word); }
});
