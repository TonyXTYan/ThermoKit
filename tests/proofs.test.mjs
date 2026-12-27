import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { equations, equationsFor } from "../js/proofs.js";
import { labs } from "../labs/models.js";

const proofs = equations.flatMap(e => e.proofs);
const local = p => p.theorem.startsWith("ThermoKit.");
const checkLine = (p,text) => {
  const line = text.split("\n")[p.line-1];
  assert.equal(line?.split(/\s+/)[0],"theorem",p.path+"#L"+p.line);
  assert.equal(line.split(/\s+/)[1],p.theorem.split(".").at(-1));
};

test("the equation catalogue covers every registered lab with distinct keys", () => {
  assert.deepEqual(new Set(equations.map(e=>e.lab)),new Set(labs.map(l=>l.name)));
  assert.deepEqual(equationsFor("unknown"),[]);
  for (const {name} of labs) {
    const records=equationsFor(name);
    assert.equal(records.length,new Set(records.map(e=>e.key)).size);
    for (const e of records) {
      assert.ok(e.latex && e.assumptions && e.proofs.length);
      assert.doesNotMatch(e.latex,/[\x00-\x1f]/);
      assert.ok(Object.isFrozen(e) && Object.isFrozen(e.proofs));
    }
  }
});

test("pinned source links identify Lean declarations, including local line numbers", () => {
  for (const p of proofs) {
    const repo=local(p)?"ThermoKit":"physlib_StatisticalMechanics";
    assert.match(p.revision,/^[a-f0-9]{40}$/);
    assert.match(p.path,/^[A-Za-z/]+\.lean$/);
    assert.ok(Number.isSafeInteger(p.line) && p.line>0);
    assert.equal(p.url,"https://github.com/TonyXTYan/"+repo+"/blob/"+p.revision+"/"+p.path+"#L"+p.line);
    if (p.reference) assert.equal(p.reference,"https://tonyxtyan.github.io/"+repo+"/"+
      p.path.replace(/\.lean$/,".html#")+p.theorem);
    if (local(p)) {
      const text=readFileSync(new URL("../"+p.path,import.meta.url),"utf8");
      checkLine(p,text);
      const namespaces=text.split("\n").slice(0,p.line-1).filter(l=>l.startsWith("namespace "));
      assert.equal(namespaces.at(-1),"namespace "+p.theorem.split(".")[1]);
    }
  }
});

// Optional integration check uses the exact commits, even when both projects
// have moved on. Ordinary offline tests never require another repository.
if (process.env.STAT_MECH_REPO) test("all pinned links match the two Git trees and compiled reference", () => {
  const cache=new Map();
  const read=(p,path) => {
    const cwd=local(p)?new URL("../",import.meta.url):process.env.STAT_MECH_REPO;
    const id=p.revision+":"+path;
    if (!cache.has(id)) cache.set(id,execFileSync("git",["show",id],{cwd,encoding:"utf8"}));
    return cache.get(id);
  };
  for (const p of proofs) {
    checkLine(p,read(p,p.path));
    if (!local(p)) {
      const row=read(p,"docs/declarations.tsv").split("\n").find(l=>l.startsWith(p.theorem+"\t"));
      assert.equal(row?.split("\t")[1],"theorem",p.theorem);
      assert.equal(row.split("\t")[3],p.path);
    }
  }
});
