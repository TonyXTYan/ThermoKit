// Build the native Pages tree from the same locally rebuilt offline app.
// Private ThermoKit stays private; never use this command to publish to another repo.
import { readFileSync, writeFileSync, cpSync, mkdirSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { labs } from "../labs/models.js";
import { frames, crop } from "../labs/thumbnails.js";
import { components } from "../labs/texcast.js";
import { catalogueAdapter as adapter } from "../site/shared/catalogue-adapter.mjs";
import { buildDocs } from "./site-docs/build.mjs";
const [target,...flags]=process.argv.slice(2);
if(!target||flags.length>2||flags.length===1||flags[0]&&flags[0]!=="--revision")throw Error("Usage: node tools/build_site.mjs OUT [--revision SHA]");
const root=resolve(import.meta.dirname,".."),out=resolve(target),site=join(root,"site");
if(existsSync(out))throw Error("Use a fresh output directory; refusing to overwrite "+out);
const revision=flags[1]||process.env.GITHUB_SHA||execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
if(!/^[0-9a-f]{40}$/.test(revision))throw Error("Expected immutable source revision");
const read=p=>readFileSync(join(root,p),"utf8"),json=p=>JSON.parse(read(p));
const sha256=x=>createHash("sha256").update(x).digest("hex");
const gitBlob=s=>createHash("sha1").update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest("hex");
const safe=s=>String(s??"").replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const put=(p,v)=>writeFileSync(join(out,p),v);
const copy=(from,to)=>cpSync(join(root,from),join(out,to),{recursive:true});
const core=json("site/shared/core-manifest.json");
const lock=read("labs-shared.lock").trim();
if(!/^[0-9a-f]{40}$/.test(lock)||lock!=="9d7ae57dbe66eebc378b047d45fde490d8616c27")throw Error("Shared core pin mismatch");
for(const [name,hash] of Object.entries(core.files))if(existsSync(join(site,"shared",name))&&sha256(read("site/shared/"+name))!==hash)throw Error("Vendored shared core changed: "+name);
const records=json("site/catalogue.json"),names=labs.map(d=>d.name);
if(records.length!==19||new Set(records.map(r=>r.id)).size!==19||records.some(r=>!names.includes(r.id))||names.length!==23)throw Error("Reviewed catalogue/native route inventory changed");
for(const r of records){r.topic=adapter.topic(r.id);if(r.example&&(!r.source||!r.language||!r.doc))throw Error("Unpinned excerpt "+r.id);}
const remainder=labs.filter(d=>!records.some(r=>r.id===d.name));
const guideRoutes=new Set(json("site/guide-sources.json").map(d=>"docs/"+d.route));
if(records.some(r=>r.doc&&!guideRoutes.has(r.doc)))throw Error("Missing guide route");
const film=read("site/intro/ThermoKit-Flow.html"),patch=json("site/intro/embed-patch.json");
if(gitBlob(film)!==patch.source_blob)throw Error("Approved interactive film changed; reconcile embed adapter");
const lines=film.split("\n");
for(const h of [...patch.hunks].reverse()){if(JSON.stringify(lines.slice(h.at,h.at+h.remove.length))!==JSON.stringify(h.remove))throw Error("Film patch no longer applies");lines.splice(h.at,h.remove.length,...h.replace);}
const embed=lines.join("\n");if(gitBlob(embed)!==patch.output_blob)throw Error("Embedding film changed");
const assetPin=read("assets-only.lock").trim(),poster=readFileSync(join(site,"media/intro.jpg"));
if(assetPin!=="e9b40e50df1bb2d6b7696940022e4aee473ebbdd"||sha256(poster)!=="3ae13ffb4069fa3273e18570e2f2dd43f877419934dc38269e1bf58f1de9289e")throw Error("Run site/media.py against the pinned asset commit");
mkdirSync(out,{recursive:true});
copy("site/shared","shared");copy("site/unified-kit.css","unified-kit.css");copy("site/unified-kit.mjs","unified-kit.mjs");
for(const folder of ["native","lab","intro","stills","showcase","library"])mkdirSync(join(out,folder));
copy("dist/index.html","native/index.html");copy("dist/thermokit-demos.js","thermokit-demos.js");
put("intro/ThermoKit-Flow.html",film);put("intro/deck.html",embed);put("intro/heat.jpg",poster);
const palette={};const theme=read("labs/theme.css");
for(const name of ["light","dark"]){const css=theme.split(`[data-theme="${name}"]`)[1].split("}")[0];const values=Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[\da-f]+)/gi)].map(([,k,v])=>[k,v]));palette[name]={...values,grid:values.line};}
const renderer=components(palette);
for(const r of records)for(const theme of ["light","dark"]){
 let svg=renderer["thermokit-"+r.id].svg({theme,...frames[r.id]},{width:510,height:314});
 if(crop[r.id])svg=svg.replace(/viewBox="[^"]*"/,`viewBox="${crop[r.id]}"`);
 if(!svg.includes("<svg")||/\b(?:NaN|Infinity)\b/.test(svg))throw Error("Invalid native still "+r.id);
 put(`stills/${r.id}-${theme}.svg`,svg);
}
const links = `<link rel="stylesheet" href="shared/thermo.css"><link rel="stylesheet" href="shared/typography.css"><link rel="stylesheet" href="shared/site-nav.css"><link rel="stylesheet" href="shared/compact-home.css"><link rel="stylesheet" href="shared/paired-home.css"><link rel="stylesheet" href="shared/problem-showcases.css"><link rel="stylesheet" href="shared/code-showcases.css"><link rel="stylesheet" href="shared/code-actions.css"><link rel="stylesheet" href="shared/reading.css"><link rel="stylesheet" href="shared/live-intro.css"><link rel="stylesheet" href="shared/catalogue.css"><link rel="stylesheet" href="shared/showcase-info.css"><link rel="stylesheet" href="unified-kit.css"><link rel="stylesheet" href="shared/unified-home-actions.css"><link rel="stylesheet" href="shared/unified-footer.css">`;
const legacy=`<script>{const u=new URL(location.href),ids=${JSON.stringify(names)},id=u.hash.slice(1).split("?")[0];if(ids.includes(id)){const t=new URL("lab/",u);t.hash=u.hash;t.search=u.search;location.replace(t.href)}else{const q=u.searchParams; if(["system","reduce","full"].includes(q.get("motion"))){if(!q.has("readingMotion"))q.set("readingMotion",q.get("motion"));q.delete("motion")}let saved={};try{saved=JSON.parse(localStorage.getItem("physics-ui-browse-ThermoKit"))||{}}catch{}if(!q.has("view")&&!["grid","list"].includes(saved.view))q.set("view","list");if(!q.has("density")&&!["compact","normal","spacious"].includes(saved.density))q.set("density","compact");if(u.href!==location.href)history.replaceState(history.state,"",u)}}</script>`;
const cards=records.map(r=>{
 const attrs=r.example?` data-example="${safe(r.example)}" data-example-language="${safe(r.language)}" data-example-source="${safe(r.source)}" data-example-doc="${safe(r.doc)}"`:"";
 return `<li><a class="card" data-kit-destination="lab" href="lab/#${r.id}"${attrs}><span class="picture" data-thermo-preview="${r.id}" data-light="stills/${r.id}-light.svg" data-dark="stills/${r.id}-dark.svg"><img src="stills/${r.id}-light.svg" alt="" width="510" height="314" loading="lazy"></span><b>${safe(r.title)}</b><span>${safe(r.description)}</span></a></li>`;
}).join("");
const landing=`<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ThermoKit · Heat, work and fluctuations</title>${links}${legacy}</head><body class="catalogue-page thermo-page kit-home kit-home-v48 kit-unified" data-kit-page="showcase" data-kit-unified="ThermoKit"><a class="skip" href="#main">Skip to simulations</a><nav class="kit-site-nav" aria-label="Kit navigation"><a class="kit-nav-name" href="#main">ThermoKit</a><a href="#catalogue">Simulations</a><a href="#library">Library</a><a href="docs/" data-kit-destination="docs">Documentation</a></nav><main id="main" class="compact-home-content"><header class="compact-intro"><div><h1>ThermoKit</h1><p>Follow heat and work through gases and engines, then see how microscopic fluctuations give rise to thermodynamic laws.</p></div><figure class="compact-intro-art" data-live-intro="tail" aria-label="Entropy Works"><div class="intro-stage"><img class="intro-poster" src="intro/heat.jpg" width="1280" height="720" alt="Entropy Works"><iframe data-src="intro/deck.html" tabindex="-1" aria-hidden="true" title="Entropy Works — live TeXCast scene"></iframe><div class="intro-actions"><button type="button" data-intro-toggle hidden>Play</button><button type="button" data-intro-replay hidden>Replay</button><a data-intro-explore data-intro-sandbox href="intro/deck.html">Sandbox</a></div></div><figcaption class="intro-caption">Ideal gas, Stirling and mixing. The final particles remain live. <span class="intro-status" data-intro-status>Live TeXCast</span></figcaption></figure></header><section id="labs" class="unified-catalogue"><h2>Simulations</h2><p>19 ordinary thermodynamics and statistical mechanics labs in the reviewed catalogue. All 23 native experiments remain available.</p><div id="catalogue"></div><div class="shared-ui-choices"><label>Theme<select id="catalogueLayout"><option value="native">Modern</option><option value="plain">Academic</option></select></label><label>Appearance<select id="catalogueTheme">${["system","light","dark","contrast"].map(v=>`<option value="${v}">${safe(v)}</option>`).join("")}</select></label></div><ul class="labs">${cards}</ul></section><section id="library"><h2>Native library</h2><p>Four additional native experiments remain available through their own interface.</p><ul>${remainder.map(d=>`<li><a data-kit-destination="lab" href="lab/#${d.name}">${safe(d.title)}</a></li>`).join("")}</ul><p><a href="native/">Standalone offline lab file</a> · <a href="docs/" data-kit-destination="docs">Model documentation</a></p></section></main><footer class="compact-footer"><a href="#library">Library and backends</a><a href="docs/" data-kit-destination="docs">Documentation</a><a href="native/">Offline original</a><span>ThermoKit by Tony Yan · MIT licence.</span></footer><script type="module" src="shared/live-intro.mjs"></script><script type="module" src="shared/catalogue-v50.mjs"></script><script type="module" src="shared/preview.mjs"></script><script type="module" src="shared/site-nav.mjs"></script><script type="module" src="unified-kit.mjs"></script></body></html>`;
put("index.html",landing);put("catalogue-data.json",JSON.stringify(records));
const alias=anchor=>`<!doctype html><meta charset="utf-8"><link rel="canonical" href="../#${anchor}"><title>ThermoKit</title><a href="../#${anchor}">Open ThermoKit</a><script>const u=new URL("../",location.href);u.search=location.search;u.hash=location.hash||"${anchor}";location.replace(u.href)</script>`;
put("showcase/index.html",alias("catalogue"));put("library/index.html",alias("library"));
const offline=read("dist/index.html");
if(!offline.includes("</head>")||!offline.includes("<header>"))throw Error("Native page markers missing");
put("lab/index.html",offline.replace("</head>",'<link rel="stylesheet" href="../shared/lab-site-nav.css"></head>').replace("<header>",'<nav class="thermo-kit-nav" aria-label="Kit navigation"><a href="../">ThermoKit</a><a href="../#catalogue">Simulations</a><a href="../docs/">Documentation</a><a id="native-offline" href="../native/">Offline original</a></nav><header>').replace("</body>",'<nav id="kit-related" class="kit-related" aria-label="Related simulations" hidden><strong>Related simulations</strong><div></div></nav><script type="module" src="../shared/lab-site-nav.mjs"></script></body>'));
buildDocs(root,out,revision);
put("site-manifest.json",JSON.stringify({source_revision:revision,shared_core:lock,assets_only:assetPin,offline_sha256:sha256(offline),film_blob:gitBlob(film),embedding_blob:gitBlob(embed),reviewed_labs:records.length,native_labs:names.length},null,2)+"\n");
console.log(`Generated native site: ${records.length} catalogue cards, ${names.length} lab routes, verified film and poster`);
