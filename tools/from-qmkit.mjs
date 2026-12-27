// Check the local copies with node tools/from-qmkit.mjs --sums.
// Pass --check or --write followed by a QMKit checkout to compare or regenerate.
// Only this optional refresh reads upstream, always from the pinned Git objects.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const commit = "adba4ab1d2e9a4741fa63ff2a57715703d11b267";
const root = new URL("../", import.meta.url);
const sha256 = data => createHash("sha256").update(data).digest("hex");
const [mode = "--sums", checkout, ...extra] = process.argv.slice(2);
const sums = mode === "--sums" && checkout === undefined;
const upstream = ["--check", "--write"].includes(mode) && checkout && !checkout.startsWith("--");
if (extra.length || !(sums || upstream)) {
  throw new Error("Usage: node tools/from-qmkit.mjs [--sums | --check <checkout> | --write <checkout>]");
}

// Inclusive source lines in the revision above. Keep the parameter checks and
// synchronous run lifecycle. Omit QM-specific grids, backends and workers.
const sections = {
  "define.js": [
    [4, 10], [16, 26], [65, 66], [68, 70], [75, 78],
    '  return Object.freeze({ readings: frame => frame, ...demo, backends: ["js"] });',
    [92, 94], '  const p = Object.hasOwn(demo.params, name) && demo.params[name];',
    [96, 102], [109, 120], [137, 138], [140, 151],
  ],
  "run.js": [
    [4, 4], [6, 22], [26, 29],
    '  constructor(demo, given = {}, { seed = null } = {}) {',
    '    Object.assign(this, { demo, seed });',
    [34, 40], '    this.#sim = this.demo.simulate(this.params, { random: randomFrom(this.sample) });',
    [43, 43], [45, 45], [69, 71], [85, 87], [92, 97],
    '    return this.demo.clock.pace(this.params, this.#sim);',
    [99, 99], '  set(given) {', [110, 115],
    '    if (this.#sim.set?.(this.params, deep)) return "kept";',
    [127, 132], '      this.#sim.advance(to - this.t);',
    [134, 144], '      this.#sim.seek(to);',
    [146, 151], [159, 160], '    return (this.#frame ??= this.#sim.frame());',
    [162, 162], [167, 172],
  ],
};

function install(path, text) {
  const file = new URL(path, root);
  if (mode === "--write") writeFileSync(file, text);
  else if (readFileSync(file, "utf8") !== text) throw new Error(`Unexpected changes in ${path}`);
}

const files = [];
for (const [name, parts] of Object.entries(sections)) {
  const source = `demos/kit/${name}`;
  const path = `labs/kit/${name}`;
  if (mode !== "--sums") {
    const lines = execFileSync("git", ["-C", checkout, "show", `${commit}:${source}`], { encoding: "utf8" }).split("\n");
    const code = parts.map(p => typeof p === "string" ? p : lines.slice(p[0] - 1, p[1]).join("\n"));
    const credit = `// Adapted from QMKit ${source}, MIT © 2026 Tony Yan. See THIRD_PARTY_NOTICES.md and tools/from-qmkit.mjs.`;
    install(path, [credit, ...code, ""].join("\n"));
  }
  files.push({ source, path, sha256: sha256(readFileSync(new URL(path, root))) });
}
const record = { repository: "https://github.com/TonyXTYan/QMKit", commit, licence: "MIT", files };
install("labs/qmkit.json", JSON.stringify(record, null, 2) + "\n");
