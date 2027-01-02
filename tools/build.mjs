import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { posix } from "node:path";
import { Script } from "node:vm";

const args = process.argv.slice(2);
if (args.some(arg => !["--check", "--demos-only"].includes(arg)) || new Set(args).size !== args.length) {
  throw new Error("Usage: node tools/build.mjs [--check] [--demos-only]");
}

const root = new URL("../", import.meta.url);
const read = name => readFileSync(new URL(name, root), "utf8");
const modules = new Map();

// This small graph uses named imports and exported declarations only. Each
// module gets its own scope in the standalone file, including on file:// URLs.
function include(name) {
  if (modules.has(name)) return modules.get(name).id;
  const exports = [], wanted = [];
  const body = read(name)
    .replace(/^import \{ ([\w, ]+) \} from "(.+)";$/gm, (_, names, path) => {
      const from = posix.join(posix.dirname(name), path), id = include(from);
      wanted.push([from, names.split(", ")]);
      return `const { ${names} } = ${id};`;
    })
    .replace(/^export (const|function|class) (\w+)/gm, (_, type, key) => {
      exports.push(key);
      return `${type} ${key}`;
    });
  const id = `module${modules.size}`;
  // Only the first name of `export const a = …, b = …` is seen above. Say so here, not on the page.
  for (const [from, names] of wanted) for (const key of names) {
    if (!modules.get(from).exports.includes(key)) throw new Error(`${name} imports ${key}, which the bundle does not find in ${from}`);
  }
  modules.set(name, { id, exports, code: `// ${name}\nconst ${id} = (() => {\n${body}\nreturn {${exports.join(", ")}};\n})();` });
  return id;
}

const notices = read("LICENSE") + "\n" + read("THIRD_PARTY_NOTICES.md");
const theme = read("labs/theme.css");
function bundle(name) {
  modules.clear();
  const entry = include(name);
  const script = `"use strict";\n` + [...modules.values()].map(m => m.code).join("\n");
  new Script(script);
  return { entry, script };
}

function output(file, content) {
  if (args.includes("--check")) {
    if (content !== read(file)) throw new Error(`Rebuild ${file} with node tools/build.mjs`);
  } else {
    mkdirSync(new URL("dist/", root), { recursive: true });
    writeFileSync(new URL(file, root), content);
  }
}

if (!args.includes("--demos-only")) {
  const { script } = bundle("labs/app.js"), worker = bundle("js/map-worker.js").script;
  const html = read("labs/page.html")
    .replace('<link rel="stylesheet" href="labs/style.css">', () => `<style>\n${theme}\n${read("labs/style.css")}\n${read("labs/workbench.css")}</style>`)
    .replace('<script type="module" src="labs/app.js"></script>', () =>
      `<script type="text/plain" id="notices">${notices}</script>\n<script type="text/plain" id="map-worker">${worker}</script>\n<script>\n${script}\n</script>`);
  output("dist/index.html", html);
}

// TeXCast evaluates a classic script in both its browser player and its
// DOM-free still renderer. Embed the same colours without requiring CSS.
const themes = {};
for (const name of ["light", "dark"]) {
  const css = theme.split(`[data-theme="${name}"]`)[1].split("}")[0];
  const palette = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]+)/gi)].map(([, k, v]) => [k, v]));
  themes[name] = { ...palette, grid: palette.line };
}
const { entry, script } = bundle("labs/texcast.js");
const demos = `/*\n${notices}\n*/
(() => {
${script}
const components = ${entry}.components(${JSON.stringify(themes)});
function register(deck = globalThis.TeXCast) {
  for (const [name, spec] of Object.entries(components)) deck.component(name, spec);
}
globalThis.ThermoKitDemos = { components, register };
if (typeof globalThis.TeXCast?.component === "function") register();
})();
`;
new Script(demos);
output("dist/thermokit-demos.js", demos);
