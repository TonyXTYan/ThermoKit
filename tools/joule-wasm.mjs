// node tools/joule-wasm.mjs            builds rust/joule and writes js/joule-wasm.js
// node tools/joule-wasm.mjs --check    builds it and complains if js/joule-wasm.js holds anything else
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLCHAIN = "1.85.1"; // the one that CI uses. Another one may give other bytes
const folder = fileURLToPath(new URL("../rust/joule/", import.meta.url)), file = new URL("../js/joule-wasm.js", import.meta.url);
const target = process.env.CARGO_TARGET_DIR || resolve(folder, "target");
execFileSync("cargo", ["build", "--release", "--locked", "--target", "wasm32-unknown-unknown"], {
  cwd: folder, stdio: "inherit", env: { ...process.env, RUSTUP_TOOLCHAIN: TOOLCHAIN, CARGO_TARGET_DIR: target, RUSTFLAGS: `-C target-feature=+simd128 --remap-path-prefix=${folder}=joule` },
});
const bytes = readFileSync(resolve(target, "wasm32-unknown-unknown", "release", "joule.wasm")), module = new WebAssembly.Module(bytes);
if (WebAssembly.Module.imports(module).some((it) => it.module !== "Math" && !(it.module === "card" && it.name === "solve"))) throw new Error("The kernel must need nothing from outside but powers and the graphics card.");
const text = `// Built from rust/joule by tools/joule-wasm.mjs. Don't edit this file.\nexport const wasm = "${bytes.toString("base64")}";\n`;
if (!process.argv.includes("--check")) writeFileSync(file, text);
else if (readFileSync(file, "utf8") !== text) throw new Error("js/joule-wasm.js isn't what rust/joule builds. Run node tools/joule-wasm.mjs");
console.log(`The Joule Box's kernel: ${bytes.length} bytes`);
