// node tools/motion-wasm.mjs            builds rust/motion and writes js/motion-wasm.js
// node tools/motion-wasm.mjs --check    builds it and complains if js/motion-wasm.js holds anything else
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOLCHAIN = "1.85.1"; // the one that CI uses. Another one may give other bytes
const folder = fileURLToPath(new URL("../rust/motion/", import.meta.url)), file = new URL("../js/motion-wasm.js", import.meta.url);
const target = process.env.CARGO_TARGET_DIR || resolve(folder, "target");
const sysroot = execFileSync("rustc", ["--print", "sysroot"], { encoding: "utf8", env: { ...process.env, RUSTUP_TOOLCHAIN: TOOLCHAIN } }).trim();
execFileSync("cargo", ["build", "--release", "--locked", "--target", "wasm32-unknown-unknown"], {
  cwd: folder, stdio: "inherit", env: { ...process.env, RUSTUP_TOOLCHAIN: TOOLCHAIN, CARGO_TARGET_DIR: target,
    RUSTFLAGS: `-C target-feature=+simd128 --remap-path-prefix=${folder}=motion --remap-path-prefix=${sysroot}=rust` },
});
const bytes = readFileSync(resolve(target, "wasm32-unknown-unknown", "release", "motion.wasm"));
if (WebAssembly.Module.imports(new WebAssembly.Module(bytes)).length) throw new Error("The module must need nothing from outside.");
const text = `// Built from rust/motion by tools/motion-wasm.mjs. Don't edit this file.\nexport const wasm = "${bytes.toString("base64")}";\n`;
if (!process.argv.includes("--check")) writeFileSync(file, text);
else if (readFileSync(file, "utf8") !== text) throw new Error("js/motion-wasm.js isn't what rust/motion builds. Run node tools/motion-wasm.mjs");
console.log(`The particles of the mixing lab: ${bytes.length} bytes`);
