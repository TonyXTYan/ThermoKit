import test from "node:test";
import assert from "node:assert/strict";
import { explain } from "../labs/help.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

test("every setting of the Stirling lab says what it does", () => {
  const lab = labs.find(d => d.name==="stirling");
  for (const drive of ["gamma","pancake","syringes","wheel","pistons"]) for (const physics of ["ideal","real"]) {
    const { params } = new Run(lab,{drive,physics});
    for (const [key,spec] of Object.entries(lab.params)) {
      if (key==="drive" || (spec.when && !spec.when(params))) continue;
      const words = explain(key,params);
      assert.ok(words.length>60,`${drive} ${physics} ${key}`);
      assert.doesNotMatch(words,/undefined/);
    }
  }
});
