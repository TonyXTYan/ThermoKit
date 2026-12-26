// Run after the release builds. No Rust or WASM dependency in the labs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { compare, javascript, references } from "../oracle/compare.mjs";

const target = process.env.CARGO_TARGET_DIR || fileURLToPath(new URL("../rust/target",import.meta.url));
const native = resolve(target,"release",process.platform === "win32" ? "thermokit.exe" : "thermokit");
const bytes = readFileSync(resolve(target,"wasm32-unknown-unknown/release/thermokit.wasm"));
const {module,instance} = await WebAssembly.instantiate(bytes);
assert.deepEqual(WebAssembly.Module.imports(module),[]);
const {thermo_eval,thermo_liquid} = instance.exports;
const rows = references();
const input = rows.map(({id,inputs}) => [id,...inputs].join(",")).join("\n")+"\n";
const lines = execFileSync(native,[],{input,encoding:"utf8"}).trim().split(/\r?\n/);
assert.equal(lines.length,rows.length);
let nativeError = 0, wasmError = 0;
rows.forEach((row,i) => {
  const fields = lines[i].split(",");
  assert.ok(fields.every(s => s.trim()));
  nativeError = Math.max(nativeError, compare(row,fields.map(Number)));
  const result = [0,1,2].map(j => thermo_eval(row.id,j,...row.inputs));
  wasmError = Math.max(wasmError, compare(row,result));
});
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
console.log(rows.length+" cases each, maximum scaled errors: native "+nativeError+", WASM "+wasmError);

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
  peak = Math.max(peak,compare({expected,label},result,id === 5 ? 2e-9 : 2e-11));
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
  crossCheck(18,between(50,1000),between(100,500),1+i%9);
  crossCheck(19,between(250,350),between(.2,1.2),between(.5,3),between(0,10));
  crossCheck(20,between(.5,4),i%2 ? -1 : 1,2*(i%5-2),between(-.5,.5));
  crossCheck(21,between(.1,8));
  crossCheck(22,between(500,12000),between(.2,5));
  crossCheck(23,between(.8,1.15),between(.5,1),between(1,4.5));
  crossCheck(15,between(150,900),between(150,900),between(.5,4),between(.5,4),between(0,1),2+i%2);
}
for (let i=0;i<60;i++) crossCheck(24,between(.15,1.2),between(-3,-1),i%5);
console.log(count+" additional JS and WASM comparisons, peak scaled error "+peak);
