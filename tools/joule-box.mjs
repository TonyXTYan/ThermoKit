// The page of the Joule Box. Its picture is made of thousands of squares on a canvas, so it has a page of its own beside the offline file with the other labs.
//
//     write(OUT, { card, read })   into OUT/lab/joule-box/, with the modules that it needs in OUT/js/

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { wear } from "../labs/joule-box/worn.js";
import { bar, barScript, base, below, css, dress, dressed, fonts, look } from "./pages/parts.mjs";

const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
export const NAME = "joule-box", TITLE = "Joule Box";
export const LINE = "Pour lava on ice, boil a kettle dry, or build a machine of your own out of squares that hold real heat.";
export const MODULES = ["joule-box", "joule-data", "joule-scenes", "joule-sensors", "joule-bed", "joule-file", "joule-kernel", "joule-wasm", "blackbody"];

export function write(out, { card, read: more, links }) {
  const to = join(out, "lab", NAME);
  mkdirSync(to, { recursive: true });
  mkdirSync(join(out, "js"), { recursive: true });
  for (const it of MODULES) cpSync(new URL(`js/${it}.js`, root), join(out, "js", `${it}.js`));
  cpSync(new URL("js/lab-panel/", root), join(out, "js", "lab-panel"), { recursive: true, filter: (it) => !/(README\.md|take\.mjs|pin\.json)$/.test(it) });
  for (const it of ["lab.js", "draw.js", "settings.js", "brush.js", "graph.js", "log.js", "pace.js", "steady.js", "worn.js", "far.js", "hands.js", "steps.js", "worker.js", "works.js"]) cpSync(new URL(`labs/joule-box/${it}`, root), join(to, it));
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
<script type="module" src="lab.js"></script>
${barScript()}
</body>
</html>
`);
}
