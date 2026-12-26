import assert from "node:assert/strict";
import { test } from "node:test";
import { labs } from "../labs/models.js";
import { compare, fluidCases, fluidMatch, javascript, models, references } from "../oracle/compare.mjs";

const cases = references();
test("every registered lab and each fluid control set has reference cases", () => {
  assert.deepEqual(new Set(models),new Set(labs.map(lab => lab.name)));
  for (const controls of fluidCases) {
    const matches = cases.filter(row => fluidMatch(row,controls));
    assert.equal(matches.length,1,"Expected one case for "+controls.inputs);
  }
  const keys = cases.map(row => [row.id,...row.inputs].join());
  assert.equal(new Set(keys).size, cases.length, "Duplicate model settings");
});

models.forEach((lab,i) => test(lab+" shares calculation "+(i+1)+" with the numerical references", () => {
  const rows = cases.filter(row => row.id === i+1);
  assert.ok(rows.length >= 3);
  for (const row of rows) {
    // The four-stroke pressure loop uses a finite composite Simpson sum.
    compare(row, javascript(row), row.id === 5 ? 2e-9 : 2e-11);
  }
}));

test("a malformed fixture cannot silently select a valid calculation", () => {
  const header = "id,a,b,c,d,e,f,g,x,y,z\n";
  assert.throws(() => references(header+"15,600,300,1,2,1,2.5,0,1,2,3"), /dimension/);
  assert.throws(() => references(header+"15,600,300,1,2,1,0,0,1,2,3"), /dimension/);
  assert.throws(() => references(header+"8,1.5,4.5,0,0,0,0,0,1,2,3"), /flag/);
  assert.throws(() => references(header+"10,0.5,5,5,0,0,0,0,1,2,3"), /selector/);
  assert.throws(() => references(header+"11,100,200,300,250,0,0,1,1,2,3"), /padding/);
  assert.throws(() => references(header+"24,0.5,-2,1.5,0,0,0,0,1,2,3"), /neighbour/);
  assert.throws(() => references(header+"13,300,6,50,50,0,0,0,1,,3"), /Invalid row/);
});
