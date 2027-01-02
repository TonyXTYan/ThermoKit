import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// The site is not published while this fails, so find out before a merge.
test("the files copied from QMKit are as they were copied", () => {
  const { status, stderr } = spawnSync(process.execPath,[fileURLToPath(new URL("../tools/from-qmkit.mjs",import.meta.url)),"--sums"],{ encoding:"utf8" });
  assert.equal(status,0,stderr);
});
