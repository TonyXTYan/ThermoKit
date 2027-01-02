// Run after the release builds. No Rust or WASM dependency in the labs, apart from the Joule Box and Mixing, which have the same loops in JavaScript too.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { spinThresholds } from "../js/ising.js";
import { latticeKernel } from "../js/lattice-kernel.js";
import { latticeLaw } from "../js/lattice.js";
import { compare, javascript, references, tolerance } from "../oracle/compare.mjs";

const target = process.env.CARGO_TARGET_DIR || fileURLToPath(new URL("../rust/target",import.meta.url));
const native = resolve(target,"release",process.platform === "win32" ? "thermokit.exe" : "thermokit");
async function loadWasm(profile, lanes) {
  const bytes = readFileSync(resolve(target,"wasm32-unknown-unknown",profile,"thermokit.wasm"));
  const {module,instance} = await WebAssembly.instantiate(bytes);
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  assert.equal(instance.exports.thermo_lattice_lanes(),lanes);
  return instance.exports;
}
const scalar = await loadWasm("release",1), simd = await loadWasm("simd",4);
const {thermo_eval,thermo_liquid} = scalar;
const rows = references();
const input = rows.map(({id,inputs}) => [id,...inputs].join(",")).join("\n")+"\n";
const lines = execFileSync(native,[],{input,encoding:"utf8"}).trim().split(/\r?\n/);
assert.equal(lines.length,rows.length);
function checkCases(name,evaluate) {
  let peak = 0;
  rows.forEach((row,i) => {
    const result = evaluate(row,i);
    peak = Math.max(peak,compare({...row,label:name+" "+row.label},result));
  });
  console.log(name+" passed "+rows.length+" reference cases, maximum scaled error "+peak);
}
checkCases("Native Rust",(_,i) => {
  const fields = lines[i].split(",");
  assert.ok(fields.every(s => s.trim()));
  return fields.map(Number);
});
for (const [name,wasm] of [["Scalar WASM",scalar],["SIMD128 WASM",simd]]) {
  checkCases(name,({id,inputs}) => [0,1,2].map(j => wasm.thermo_eval(id,j,...inputs)));
}
for (const invalid of [NaN, Infinity, -1, 1.8, 2**32 + 1]) {
  assert.ok(Number.isNaN(thermo_eval(invalid,0,...rows[0].inputs)));
  assert.ok(Number.isNaN(thermo_eval(1,invalid,...rows[0].inputs)));
  assert.ok(Number.isNaN(thermo_liquid(11,invalid,250,40,100,85)));
}
assert.ok(Number.isNaN(thermo_liquid(11.8,0,250,40,100,85)));
assert.ok(Number.isNaN(thermo_eval(0,0,...rows[0].inputs)));
assert.ok(Number.isNaN(thermo_eval(1,3,...rows[0].inputs)));
assert.ok(Number.isNaN(thermo_eval(1,0,1,300,0,3,0,0,0)));
assert.ok(Number.isNaN(thermo_eval(15,2,600,300,1,2,.5,2.5,0)));
assert.ok(Number.isNaN(thermo_eval(24,0,.5,-2,1.5,0,0,0,0)));
assert.equal(thermo_eval(15,2,600,300,1,2,.5,0,0),thermo_eval(15,2,600,300,1,2,.5,3,0));

// Probe controls between the tabulated cases as well. These compare two
// implementations and use the JS lab as the reference, unlike the CSV.
let seed = 1337;
function between(lo,hi) {
  seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
  return lo + seed/2**32 * (hi-lo);
}
let count = 0, peak = 0;
function crossCheck(id,...args) {
  const inputs = args.concat(Array(7-args.length).fill(0));
  const expected = javascript({id,inputs});
  const result = [0,1,2].map(i => thermo_eval(id,i,...inputs));
  const label = "WASM "+id+" inputs "+inputs;
  peak = Math.max(peak,compare({expected,label},result,tolerance(id)));
  count++;
}
for (let i=0;i<60;i++) {
  const dim = 2+i%2, flag = i%2, selector = i%3;
  const n = between(.5,2), volume = between(10,48), T = between(280,1600);
  const hot = between(500,1500), cold = between(250,450);
  crossCheck(1,n,T,volume,dim,selector,between(0,1200),between(0,1.2));
  crossCheck(2,n,T,volume,dim,between(.5,2),between(.5,2));
  crossCheck(3,n,hot,cold,between(1.2,3),volume,(i>>1)%2,dim);
  crossCheck(4,flag,between(6,20),between(300,900));
  crossCheck(5,flag,between(8,20),between(0,900),between(0,30),between(30,80));
  crossCheck(6,hot,cold,between(1.2,4),between(0,100));
  crossCheck(7,between(2,25),between(76,100),between(80,100),flag,between(2.5,4.5));
  crossCheck(8,flag,between(1,4.5));
  crossCheck(9,between(1,4),between(0,1200),between(80,100));
  crossCheck(10,selector,between(5,30),between(1,10));
  crossCheck(13,between(260,360),between(2,10),between(10,90),between(0,100));
  crossCheck(14,hot,cold,between(60,120),between(0,360));
}
for (let i=0;i<60;i++) {
  const sites = 2+i, split = Math.floor(between(0,2*sites+1));
  crossCheck(16,sites,2*sites,split);
  crossCheck(17,80,between(.2,.8));
  crossCheck(27,10+i,between(.2,.8),between(.01,.15),between(0,1),between(1,2),2+i%2);
  crossCheck(18,between(50,1000),between(100,500),1+i%9);
  crossCheck(19,between(250,350),between(.2,1.2),between(.5,3),between(0,10));
  crossCheck(20,between(.5,4),i%2 ? -1 : 1,2*(i%5-2),between(-.5,.5));
  crossCheck(21,between(.1,8));
  crossCheck(22,between(500,12000),between(.2,5));
  crossCheck(23,between(.8,1.15),between(.5,1),between(1,4.5));
  crossCheck(15,between(150,900),between(150,900),between(.5,4),between(.5,4),between(0,1),2+i%2);
}
for (let i=0;i<60;i++) crossCheck(24,between(.15,1.2),between(-3,-1),i%5);
for (let n=1;n<=12;n++) {
  crossCheck(25,between(.1,5),between(0,.5));
  crossCheck(26,n,between(.2,8),n+1);
  crossCheck(34,8*n,between(1,2.5),between(250,380),n%3 ? between(1,8) : 0);
}
// Engines that run by themselves. Both must agree on which ones stop. An output
// that passes near zero is compared with the heat and work of the same run.
let stopped = 0, runs = 0;
for (let i=0;i<60;i++) {
  const id = 30+i%3, [hot,cold,film] = [[[500,1500],[250,450],[30,360]],[[305,400],[265,300],[2.5,30]],[[400,700],[275,350],[15,180]]][i%3];
  const inputs = [between(...hot),between(...cold),between(60,120),between(0,100),between(0,100),between(20,300),between(...film)];
  const result = [0,1,2].map(j => thermo_eval(id,j,...inputs));
  let expected;
  try { expected = javascript({id,inputs}); }
  catch (error) { assert.match(error.message,/stops/); }
  if (!expected) { assert.ok(result.every(Number.isNaN),"Only Rust runs on with "+inputs); stopped++; continue; }
  const size = Math.max(...expected.map(Math.abs));
  result.forEach((v,j) => assert.ok(Math.abs(v-expected[j]) <= tolerance(id)*size,"WASM "+id+" inputs "+inputs+" output "+(j+1)+" was "+v+", expected "+expected[j]));
  runs++;
}
console.log(runs+" engines that run by themselves agree between JS and scalar WASM, and "+stopped+" stop in both");
console.log(count+" additional JS and scalar WASM comparisons, peak scaled error "+peak);

// Supply identical quantised probabilities to each implementation. The
// grid comparison is exact, including the row ends and both periodic seams.
let grids = 0;
const unit = 2**31;
const table = f => Uint32Array.from([0,1,2,3,4], k => Math.round(unit*f(k)));
const gas = table(k => latticeLaw(.48,-2,k).fill);
// For h/J = -0.07 and kBT/J = 2.2 the equivalent gas has
// μ/ε = (h/J)/2 - 2 and kBT/ε = (kBT/J)/4.
const magnet = spinThresholds(2.2,-.07);
assert.deepEqual(magnet,table(k => thermo_eval(24,0,2.2/4,-.07/2-2,k,0,0,0,0)));
function checkSweep(size, seed, step, count, thresholds) {
  const start = Uint8Array.from({length:size**2},(_,i) => (i*i+17*i)%107 < 54);
  const expected = start.slice();
  latticeKernel(size).sweep(expected,thresholds,seed,step,count);
  const args = [size,seed,step,count,...thresholds];
  const result = execFileSync(native,["--lattice",...args.map(String)],{input:start});
  assert.deepEqual(new Uint8Array(result),expected,"native lattice "+args);
  for (const wasm of [scalar,simd]) {
    const grid = new Uint8Array(wasm.memory.buffer,wasm.thermo_lattice_cells(),start.length);
    grid.set(start);
    assert.equal(wasm.thermo_lattice(...args),1);
    assert.deepEqual(grid,expected,"WASM lanes "+wasm.thermo_lattice_lanes()+" lattice "+args);
  }
  grids++;
}
for (let size=8;size<=128;size+=2) {
  checkSweep(size,42,0,3,gas);
  checkSweep(size,0xffffffff,2**32-7,17,magnet);
}
for (let k=0;k<=4;k++) checkSweep(18,0,0,1,table(n => Number(n===k)));
for (const value of [1918103641,1918103642]) {
  checkSweep(8,0,0,1,new Uint32Array(5).fill(value));
}
checkSweep(30,0x80000000,Number.MAX_SAFE_INTEGER-2,2,gas);
checkSweep(128,0,Number.MAX_SAFE_INTEGER,0,magnet);

for (const wasm of [scalar,simd]) {
  const grid = new Uint8Array(wasm.memory.buffer,wasm.thermo_lattice_cells(),64);
  grid.fill(1);
  for (const args of [
    [7,0,0,1], [9,0,0,1], [130,0,0,1], [8.1,0,0,1], [8,-1,0,1],
    [8,2**32,0,1], [8,0,NaN,1], [8,0,1.5,1], [8,0,Number.MAX_SAFE_INTEGER,1],
    [8,0,0,-1], [8,0,0,.5], [8,0,0,Infinity], [8,0,0,1,unit+1], [8,0,0,1,.5],
  ]) assert.equal(wasm.thermo_lattice(...args,...gas),0);
  assert.ok(grid.every(v => v===1));
  grid[63] = 2;
  const before = grid.slice();
  for (const count of [0,1]) {
    assert.equal(wasm.thermo_lattice(8,0,0,count,...gas),0);
    assert.deepEqual(grid,before);
  }
}
console.log(grids+" grids agree exactly across JavaScript, native Rust, WASM scalar and SIMD128");

// The Joule Box's kernel is in the repo as built, since the labs need no build. Here it is built again and has to come out the same.
for (const name of ["joule-wasm.mjs","motion-wasm.mjs"]) execFileSync(process.execPath,[fileURLToPath(new URL(name,import.meta.url)),"--check"],{stdio:"inherit"});
