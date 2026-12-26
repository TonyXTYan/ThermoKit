import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { posix } from "node:path";
import { Script } from "node:vm";

const root = new URL("../", import.meta.url);
const read = name => readFileSync(new URL(name, root), "utf8");
const modules = new Map();

// This small graph uses named imports and exported declarations only. Each
// module gets its own scope in the standalone file, including on file:// URLs.
function include(name) {
  if (modules.has(name)) return modules.get(name).id;
  const exports = [];
  const body = read(name)
    .replace(/^import \{ ([\w, ]+) \} from "(.+)";$/gm, (_, names, path) =>
      `const { ${names} } = ${include(posix.join(posix.dirname(name), path))};`)
    .replace(/^export (const|function|class) (\w+)/gm, (_, type, key) => {
      exports.push(key);
      return `${type} ${key}`;
    });
  const id = `module${modules.size}`;
  modules.set(name, { id, code: `// ${name}\nconst ${id} = (() => {\n${body}\nreturn {${exports.join(", ")}};\n})();` });
  return id;
}

include("labs/app.js");
const script = `"use strict";\n` + [...modules.values()].map(m => m.code).join("\n");
new Script(script);
const notices = read("LICENSE") + "\n" + read("THIRD_PARTY_NOTICES.md");
const html = read("labs/page.html")
  .replace('<link rel="stylesheet" href="labs/style.css">', () => `<style>\n${read("labs/theme.css")}\n${read("labs/style.css")}</style>`)
  .replace('<script type="module" src="labs/app.js"></script>', () =>
    `<script type="text/plain" id="notices">${notices}</script>\n<script>\n${script}\n</script>`);
const file = "dist/index.html";
if (process.argv.includes("--check")) {
  if (html !== read(file)) throw new Error("Rebuild dist/index.html with node tools/build.mjs");
} else {
  mkdirSync(new URL("dist/", root), { recursive: true });
  writeFileSync(new URL(file, root), html);
}
