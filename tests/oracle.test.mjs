// Cross-check the public API against the independent integrals in oracle/reference.py.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { carnot, paths, process, state } from "../js/thermo.js";

const csv = readFileSync(new URL("../oracle/cases.csv", import.meta.url), "utf8");
const [header, ...rows] = csv.trim().split(/\r?\n/);
const [, ...fields] = header.split(",");
const cases = new Map(rows.map(row => {
  const [name, ...values] = row.split(",");
  return [name, values.map(Number)];
}));

for (const dim of [3, 2]) {
  const prefix = dim === 2 ? "2D-" : "";
  function check(label, actual) {
    const name = prefix + label;
    assert.equal(actual.dim, dim, name);
    const row = cases.get(name);
    fields.forEach((key, index) => {
      const expected = row[index];
      const tolerance = 1e-10 + 1e-13 * Math.abs(expected);
      assert.ok(Math.abs(actual[key] - expected) <= tolerance,
        `${name}.${key} was ${actual[key]}, expected ${expected}`);
    });
  }

  test(dim + "D ideal gas and four reversible paths agree with the reference integrals", () => {
    const gas = state(1, 300, 24, dim);
    check("gas", { ...gas, W: 0, Q: 0, dU: 0 });
    check("isothermal", process(gas, "isothermal", 12));
    check("isobaric", process(gas, "isobaric", 48));
    check("isochoric", process(gas, "isochoric", 600));
    check("adiabatic", process(gas, "adiabatic", 81));
  });

  test(dim + "D both first-law routes agree with the table at each corner", () => {
    const [heat, expand] = paths(state(1, 300, 24, dim), 2, 2);
    check("heat", heat.at(1));
    check("heat-first", heat.at(2));
    check("expand", expand.at(1));
    check("expand-first", expand.at(2));
  });

  test(dim + "D Carnot work and heat agree with quadrature after every stroke", () => {
    const cycle = carnot(1, 600, 300, 2, 10, false, dim);
    ["B", "C", "D", "A"].forEach((label, i) => check(label, cycle.at(i + 1)));
    const reverse = carnot(1, 600, 300, 2, 10, true, dim);
    ["D", "C", "B", "A"].forEach((label, i) => check("back-" + label, reverse.at(i + 1)));
  });
}
