// The hosted site: a front page with every lab, and the offline file as the page of the labs, with a way back and related labs at its bottom.
//
//     node tools/site.mjs OUT      after node tools/build.mjs. Pages runs it.
//
// The offline file itself, dist/index.html, stays as it is. The parts that the Physics Kits share are in tools/pages/.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { labs } from "../labs/models.js";
import { crop, frames } from "../labs/thumbnails.js";
import { abstract, base, below, belowCss, checks, css, dress, dressed, finder, fonts, foot, intro, introScript, known, list, listScript, look, over, proved, readMore, reads, related, share, viewScript } from "./pages/parts.mjs";
import { take } from "./pages/assets.mjs";
import { changes } from "./pages/dates.mjs";
import { lasting } from "./pages/lasting.mjs";
import { labels } from "./courses.mjs";
import { docs, proofs } from "./reads.mjs";
import * as joule from "./joule-box.mjs";

const KIT = "ThermoKit";
const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const safe = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LINKS = [["https://github.com/TonyXTYan/ThermoKit/tree/main/docs", "Documentation"], ["https://github.com/TonyXTYan/ThermoKit", "Code"]];

/** The files that work out each lab and draw it, and nothing that all labs have. Where several labs share a model, a change to it is a change to each. When they last changed is in dates.mjs. */
export const FILES = {
  "ideal-gas": ["js/thermo.js"], "first-law": ["js/thermo.js"], carnot: ["js/thermo.js"],
  temperature: ["js/heat-flow.js", "js/bodies.js", "js/atoms.js", "js/chances.js", "labs/contact-lab.js", "labs/contact.js", "labs/contact-plot.js", "labs/contact-stats.js", "labs/contact-ui.js", "labs/hold-tools.js"],
  race: ["js/race.js", "labs/race-space.js", "labs/race-plot.js", "labs/race-ui.js"],
  engines: ["js/engine.js", "labs/crank.js", "labs/piston-space.js", "labs/machine.js"], "four-stroke": ["js/four-stroke.js", "labs/four-stroke.js", "labs/piston-space.js", "labs/four-stroke-plot.js"],
  stirling: ["js/stirling.js", "labs/stirling.js", "js/gamma.js", "labs/gamma.js", "labs/gamma-plot.js", "js/pancake.js", "labs/pancake.js", "js/open-engine.js", "js/syringes.js", "labs/syringes.js", "labs/running-gear.js"],
  brayton: ["js/brayton.js", "labs/jet-space.js"], rankine: ["js/fluids.js", "labs/plant-space.js"], refrigeration: ["js/fluids.js", "labs/plant-space.js"],
  combustion: ["labs/combustion.js", "labs/jet-space.js"], ramjet: ["js/ramjet.js", "labs/ramjet.js", "labs/jet-space.js"], "staged-combustion": ["js/staged.js", "labs/rocket-space.js", "labs/routing.js"],
  vortex: ["js/vortex.js", "labs/vortex.js", "labs/vortex-space.js", "labs/separation.js"], quantum: ["js/quantum.js", "js/quantum-modes.js", "labs/quantum.js"],
  ...Object.fromEntries(["entropy", "mixing", "boltzmann", "brownian", "ising", "lattice", "radiation", "phases"].map((name) => [name, [`js/${name}.js`, `labs/${name}.js`]])),
  mixing: ["js/mixing.js", "js/mixing-stats.js", "js/discs.js", "js/flight.js", "js/motion.js", "js/motion-wasm.js", "js/touch.js", "labs/mixing.js", "labs/mixing-plots.js", "labs/box.js", "labs/brush.js", "labs/cloud.js", "labs/cloud-gl.js"],
  [joule.NAME]: ["js/joule-box.js", "js/joule-data.js", "js/joule-scenes.js", "js/joule-sensors.js", "js/joule-bed.js", "js/joule-chemistry.js", "js/joule-file.js", "js/joule-kernel.js", "js/joule-card.js", "labs/joule-box/words.js", "labs/joule-box/graphics.js", "labs/joule-box/light.js", "labs/joule-box/log.js", "labs/joule-box/pace.js", "labs/joule-box/steady.js", "labs/joule-box/worn.js", "labs/joule-box/far.js", "labs/joule-box/hands.js", "labs/joule-box/steps.js", "labs/joule-box/worker.js", "labs/joule-box/works.js", "labs/joule-box/graph.js", "labs/joule-box/lab.js", "labs/joule-box/draw.js", "labs/joule-box/settings.js", "labs/joule-box/brush.js", "labs/joule-box/page.html"],
  feedback: ["js/feedback.js", "js/demon.js", "labs/feedback.js"], bosons: ["js/bosons.js", "js/crowd.js", "labs/bosons.js"],
};
/** The film beside the name. It is on the branch assets-only, and "Play with it" opens site/intro/, where the same picture runs live and can be stirred. */
const FILM = {
  film: "media/intro-960.mp4", still: "media/intro-960.webp", more: { to: "intro/index.html", words: "Play with it", at: true },
  label: "Entropy Works, 30 seconds, without sound. A gas in a cylinder pushes a piston. The view draws back to a Stirling engine that it drives, with its loop of pressure and volume. Two gases, gold and blue, meet and mix while the count of arrangements climbs.",
};

/** The front page was the labs themselves, and a lab still has its old address: ThermoKit/#carnot goes on to ThermoKit/lab/#carnot. */
function forward(names) {
  if (names.includes(location.hash.slice(1).split("?")[0])) location.replace("lab/" + location.search + location.hash);
}
/** Every lab can be reached as lab/#name, and the Joule Box has a page of its own beside the others. */
function onward(name) {
  const go = () => { const [to, more] = location.hash.slice(1).split("?"); if (to === name) location.replace(`${name}/${more ? `?${more}` : location.search}`); };
  addEventListener("hashchange", go);
  go();
}
/** In the other kits a lab is at lab/<name>/. Here most share one page, so that address goes on to the lab's place in it, with the settings that stand after ?. */
const named = (name, title) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(title)} · ThermoKit</title>
<link rel="canonical" href="../#${name}">
<link rel="icon" href="data:,">
<script>location.replace("../#${name}" + location.search);</script>
<noscript><meta http-equiv="refresh" content="0;url=../#${name}"></noscript>
</head>
<body><p><a href="../#${name}">${safe(title)}</a> is one of the labs on this page of ThermoKit.</p></body>
</html>
`;
/** A lab opens in the colours that the front page has, "system" for the device's, and what is chosen in a lab goes back there. High contrast is the labs' own, and stays. */
function agree() {
  try {
    const KEY = "thermokit.view", known = ["system", "dark", "light"];
    const theme = () => new URLSearchParams(localStorage.getItem(KEY) ?? "").get("theme");
    const front = localStorage.getItem("qmkit-theme");
    if (theme() !== "contrast") {
      const view = new URLSearchParams(localStorage.getItem(KEY) ?? "");
      view.set("theme", known.includes(front) ? front : "system");
      localStorage.setItem(KEY, String(view));
    }
    const was = theme();
    addEventListener("pagehide", () => { if (theme() !== was && known.includes(theme())) localStorage.setItem("qmkit-theme", theme()); });
  } catch { /* each page has its own style then */ }
}
/** Shows the related labs of the lab that is open, and where to read more about it. */
function relate() {
  const open = () => {
    const name = location.hash.slice(1).split("?")[0];
    const its = document.querySelector(`template[data-of="${CSS.escape(name)}"]`) ?? document.querySelector("template[data-of]");
    const parts = its.content.cloneNode(true);
    for (const it of document.querySelectorAll("#lab-bar .read")) it.remove();
    document.querySelector("#lab-bar .told").after(...parts.querySelectorAll(".read"));
    document.getElementById("its-related").replaceChildren(parts);
  };
  addEventListener("hashchange", () => {
    open();
    scrollTo(0, 0); // from the bottom of one lab to the top of the next
  });
  open();
}

/** What belongs to this page alone in the style of its bar: the list of labs, in the same words as the buttons beside it. */
const OWN = `.embed .below, .embed > .intro { display: none; }
.intro { border-top: 0; background: var(--paper); border-bottom: 1px solid var(--line); }
#lab-bar > .intro { position: sticky; top: 49px; z-index: 3; }
#lab-bar #lab-picker { width: auto; max-width: 190px; height: 36px; margin: 0 6px 0 0; padding: 0 6px; font: inherit; font-size: 15px; color: var(--ink); background: var(--paper); border: 1px solid var(--line); border-radius: var(--corner); text-overflow: ellipsis; }
`;

/** Where to read more about a lab: the part of the documentation about it, and what Lean has proved. */
export const reading = (name) => {
  const [file, heading, words] = docs[name];
  return {
    docs: { to: `https://github.com/TonyXTYan/ThermoKit/blob/main/${file}#${heading}`, words },
    lean: proved(new URL("lean/ThermoKit/", root), "https://github.com/TonyXTYan/ThermoKit/blob/main/lean/ThermoKit/", proofs[name]),
  };
};

/** Takes the elements that a test picks out of an SVG, with what is in them. */
function without(svg, test) {
  let out = "";
  let skip = 0;
  for (const [piece, close, name, more, single] of svg.matchAll(/<(\/?)([\w:]+)([^>]*?)(\/?)>|[^<]+/g)) {
    if (!name) out += skip ? "" : piece;
    else if (skip) skip += close ? -1 : single ? 0 : 1;
    else if (!close && test(name, more)) skip = single ? 0 : 1;
    else {
      // As a file, an SVG may not give an attribute twice. A page goes by the first.
      const seen = new Set();
      out += piece.replace(/ ([\w:-]+)="[^"]*"/g, (it, key) => (seen.size === seen.add(key).size ? "" : it));
    }
  }
  return out;
}
/** A lab's picture for a card, as labs/thumbnails.js makes them for the menu of the offline file. */
export const picture = (components, name, theme) => trimmed(components[`thermokit-${name}`].svg({ theme, ...frames[name] }, { width: 510, height: 314 }), name);
/** Of what a lab draws, the part that a card shows, without the words. The clips are made with it too, by thumbs/record.mjs on the branch assets-only. */
export function trimmed(svg, name) {
  if (!svg.startsWith("<svg") || /\b(NaN|Infinity|undefined)\b/.test(svg)) throw new Error(`no picture of ${name}`);
  const bare = without(svg, (tag, more) => ["title", "desc", "text"].includes(tag) || /class="[^"]*\b(note|stage-band|jet-readings)\b/.test(more));
  const [x, y, w, h] = crop[name]?.split(" ") ?? [];
  return (!w ? bare : bare // the picture is wider than what is cut out, and nothing beside that may show
    .replace(/viewBox="[^"]*"/, `viewBox="${crop[name]}"`)
    .replace(/^(<svg[^>]*>)([\s\S]*)(<\/svg>\s*)$/, `$1<clipPath id="cut"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#cut)">$2</g>$3`))
    .replace(/stroke-width="([\d.]+)"/g, (it, width) => (width > 0 && width < 3 ? `stroke-width="${width * 1.5}"` : it)); // fine lines, in a small picture
}

export function write(out) {
  const put = (file, text) => writeFileSync(join(out, file), text);
  mkdirSync(join(out, "lab"), { recursive: true });
  mkdirSync(join(out, "pictures"), { recursive: true });
  runInThisContext(read("dist/thermokit-demos.js"));
  const { components } = globalThis.ThermoKitDemos;
  const all = Object.fromEntries([...labs, { name: joule.NAME, title: joule.TITLE, line: joule.LINE }].map((lab) => [lab.name, lab]));
  const names = [...known(KIT).filter((name) => all[name]), ...Object.keys(all).filter((name) => !known(KIT).includes(name))];
  const here = names.filter((name) => name !== joule.NAME); // the labs that share one page, and draw their own pictures
  for (const name of here) for (const theme of ["dark", "light"]) put(`pictures/${name}-${theme}.svg`, picture(components, name, theme));

  const clip = (name, theme) => `pictures/${name}-${theme}.mp4`;
  take({ root: fileURLToPath(root), files: names.flatMap((name) => ["dark", "light"].map((theme) => [`thumbs/${name}-${theme}.mp4`, clip(name, theme)])), out });
  const card = (up, lab) => (name) => all[name] && `<a class="card" href="${lab}${name === joule.NAME ? `${name}/` : `#${name}`}"><span class="picture">${["dark", "light"].map((theme) =>
    `<img class="when-${theme}" src="${up}pictures/${name}-${theme}.${name === joule.NAME ? "webp" : "svg"}" width="640" height="400" alt="" loading="lazy" decoding="async">${up ? "" : `<video class="when-${theme}" src="${clip(name, theme)}" width="960" height="600" muted loop playsinline preload="none" tabindex="-1" aria-hidden="true"></video>`}`).join("")}</span>
<h3>${safe(all[name].title)}</h3><p>${safe(all[name].line)}</p></a>`;

  const dates = changes({ root: fileURLToPath(root), files: FILES });
  put("pages.css", `${base()}\n${css()}`);
  put("index.html", `<!doctype html>
<html lang="en" ${dress(KIT)}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ThermoKit: labs on heat and statistical mechanics</title>
<meta name="description" content="${safe(abstract(KIT, names.length))}">
<script>(${String(forward)})(${JSON.stringify(names)});</script>
${dressed("qmkit-theme")}
<link rel="icon" href="data:,">
${fonts()}
<link rel="stylesheet" href="pages.css">
</head>
<body>
<a class="skip" href="#labs">Skip to the labs</a>
<header class="top">
<h1>ThermoKit</h1>
<p>${safe(abstract(KIT, names.length))}</p>
${checks(KIT)}
<button class="motion" type="button" hidden>Pause the pictures</button>
${intro(FILM)}
</header>
${finder({ kit: KIT, names, links: LINKS.slice(0, 1), look, dates })}
<main>
${list({ kit: KIT, names, labels, card: card("", "lab/"), dates })}
</main>
${foot({ kit: KIT, links: LINKS })}
${listScript()}
${introScript()}
<script>
${read("tools/cards.js")}</script>
</body>
</html>
`);

  // The labs. Their page is the offline file, so whatever is checked there holds here.
  const app = read("dist/index.html");
  const [title] = /<div class="intro">[\s\S]*?<\/div>/.exec(app) ?? [];
  if (!title || app.split("<noscript>").length !== 2) throw new Error("dist/index.html has changed: tools/site.mjs looks for the name of the lab under its bar, and its <noscript>");
  // The bar that every lab has, with ThermoKit's own list of labs and menus in it. The name of the lab stays under it. The button for all labs is a link there.
  const picker = '<select id="lab-picker" aria-label="Lab" title="Go to another lab"></select>';
  const page = over({ page: app, kit: KIT, home: "../", look, id: "gallery-open", own: [picker, ["guide", "Guide", "What to try, and the model"], ["view-options", "View", "Pictures, panel and text"], ["export-options", "Export", "Link, pictures and data"]] })
    .replace("</header>", () => `</header>\n${title}`);
  const bottom = below({ kit: KIT, name: "", links: LINKS }).replace(/(<div class="below"[^>]*>)/, `$1\n<div id="its-related"></div>`);
  const templates = here.map((name) => `<template data-of="${name}">${reads(reading(name))}${readMore(reading(name))}${related({ kit: KIT, name, card: card("../", "") })}</template>`).join("\n");
  put("lab/index.html", page
    .replace("<head>", () => `<head>\n<script>(${String(onward)})("${joule.NAME}");\n(${String(agree)})();\n(${String(share)})("thermokit.view");</script>`)
    .replace("</head>", () => `<style>\n${belowCss()}${OWN}\n</style>\n${viewScript()}\n</head>`)
    .replace("<noscript>", () => `${bottom}\n${templates}\n<script>(${String(relate)})();</script>\n<noscript>`));
  for (const name of here) {
    mkdirSync(join(out, "lab", name), { recursive: true });
    put(`lab/${name}/index.html`, named(name, all[name].title));
  }
  take({ root: fileURLToPath(root), files: [["media/intro-960.mp4"], ["media/intro-960.webp"], ...["dark", "light"].map((theme) => [`thumbs/${joule.NAME}-${theme}.webp`, `pictures/${joule.NAME}-${theme}.webp`])], out });
  mkdirSync(join(out, "intro"), { recursive: true });
  put("intro/index.html", read("site/intro/ThermoKit-Flow.html"));
  put("intro/TeXCast-LICENSE", read("site/intro/reference/TeXCast-LICENSE"));
  cpSync(new URL("dist/thermokit-demos.js", root), join(out, "thermokit-demos.js"));
  joule.write(out, { card: card("../../", "../"), read: reading(joule.NAME), links: LINKS });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error("usage: node tools/site.mjs OUT");
  write(resolve(process.argv[2]));
  lasting(resolve(process.argv[2]), { alone: true }); // the last step: a visitor fetches each picture and clip once
}
