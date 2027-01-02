// The page of the Joule Box. Its picture is made of thousands of squares on a canvas, so it has a page of its own beside the offline file with the other labs.
//
//     write(OUT, { card, read })   into OUT/lab/joule-box/, with the modules that it needs in OUT/js/

import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { wear } from "../labs/joule-box/worn.js";
import { bar, barScript, base, below, css, dress, dressed, fonts, look } from "./pages/parts.mjs";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
export const NAME = "joule-box", TITLE = "Joule Box";
export const LINE = "Pour lava on ice, boil a kettle dry, or build a machine of your own out of squares that hold real heat.";
export const MODULES = ["joule-box", "joule-data", "joule-scenes", "joule-sensors", "joule-bed", "joule-chemistry", "joule-file", "joule-kernel", "joule-card", "joule-wasm", "blackbody"];

/**
 * Gives every module that the page loads the same mark, made from what they all hold, as in "./brush.js?v=1a2b3c4d5e". GitHub Pages lets a browser keep
 * a file for ten minutes, so without the mark a visitor who comes back after an update has some old modules beside new ones, and the page doesn't start.
 */
function mark(folders) {
  const files = folders.flatMap((it) => readdirSync(it).filter((name) => name.endsWith(".js")).sort().map((name) => join(it, name)));
  const texts = files.map((it) => readFileSync(it, "utf8")), hash = createHash("sha256");
  for (const it of texts) hash.update(it).update("\0");
  const v = hash.digest("hex").slice(0, 10);
  files.forEach((it, i) => writeFileSync(it, texts[i].replace(/(\bfrom |\bnew URL\()(["'])(\.[^"'?]*\.js)\2/g, `$1$2$3?v=${v}$2`)));
  return v;
}

export function write(out, { card, read: more, links }) {
  const to = join(out, "lab", NAME);
  mkdirSync(to, { recursive: true });
  mkdirSync(join(out, "js"), { recursive: true });
  for (const it of MODULES) cpSync(new URL(`js/${it}.js`, root), join(out, "js", `${it}.js`));
  cpSync(new URL("js/lab-panel/", root), join(out, "js", "lab-panel"), { recursive: true, filter: (it) => !/(README\.md|take\.mjs|pin\.json)$/.test(it) });
  for (const it of ["lab.js", "draw.js", "settings.js", "brush.js", "graph.js", "log.js", "pace.js", "steady.js", "worn.js", "far.js", "hands.js", "steps.js", "worker.js", "works.js", "shapes.js", "choices.js", "graphics.js", "light.js", "tips.js", "words.js"]) cpSync(new URL(`labs/joule-box/${it}`, root), join(to, it));
  const v = mark([to, join(out, "js"), join(out, "js", "lab-panel")]);
  writeFileSync(join(to, "index.html"), `<!doctype html>
<html lang="en" ${dress("ThermoKit")}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE} · ThermoKit</title>
<meta name="description" content="${LINE}">
${dressed("qmkit-theme")}
<script>(${String(wear)})();</script>
<link rel="icon" href="data:,">
${fonts()}
<style>
${base()}
${css()}
${read("js/lab-panel/panel.css")}
${read("labs/joule-box/lab.css")}
</style>
</head>
<body>
${bar({ kit: "ThermoKit", home: "../../", read: more, look })}
<main class="lab">
<h1>${TITLE}</h1>
<p class="line">${LINE}</p>
${read("labs/joule-box/page.html")}
</main>
${below({ kit: "ThermoKit", name: NAME, card, links, read: more })}
<script type="module" src="lab.js?v=${v}"></script>
${barScript()}
</body>
</html>
`);
}
