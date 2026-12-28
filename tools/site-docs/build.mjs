import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, basename, posix } from "node:path";
import { createHash } from "node:crypto";
import { Marked } from "marked";
import temml from "temml";

const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const hash = text => createHash("sha256").update(text).digest("hex");
const blob = text => createHash("sha1").update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest("hex");
const slug = s => s.replace(/<[^>]+>/g, "").toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
const INLINE = /^\$(?! )(?:`([^`\n]+)`|((?:\\.|[^$\\\n`])+?))(?<! )\$(?!\d)/;
const BLOCK = /^\$\$\s*\n([\s\S]*?)\n\s*\$\$(?:\n|$)/;
export const math = (tex, display) => temml.renderToString(tex, {displayMode:display,throwOnError:true,strict:false});

const view = `<details class="kit-view" data-kit-view><summary>View</summary><div class="kit-view-body"><fieldset><legend>Theme</legend><label><input type="radio" name="layout" value="native"> Modern</label><label><input type="radio" name="layout" value="plain"> Academic</label></fieldset><fieldset><legend>Appearance</legend>${["system","light","dark","contrast"].map(v=>`<label><input type="radio" name="theme" value="${v}"> ${v}</label>`).join("")}</fieldset><fieldset><legend>Text size</legend>${["90","100","120","140","160"].map(v=>`<label><input type="radio" name="size" value="${v}"> ${v}%</label>`).join("")}</fieldset><fieldset><legend>Motion</legend>${["system","reduce","full"].map(v=>`<label><input type="radio" name="motion" value="${v}"> ${v}</label>`).join("")}</fieldset><button type="button" data-kit-view-done>Done</button></div></details>`;
const repo = "https://github.com/TonyXTYan/ThermoKit";
export function buildDocs(root, out, revision) {
 const definitions = JSON.parse(readFileSync(join(root,"site/guide-sources.json"),"utf8"));
 const byPath = new Map(definitions.map(p=>[p.path,p.route]));
 const docs = definitions.map(p=> {
  const source=readFileSync(join(root,p.path),"utf8");
  const title=source.match(/^# (.+)$/m)?.[1] || basename(p.path);
  return {...p,source,title};
 });
 const index=[], manifest={kit:"ThermoKit",revision,routes_relative_to:"docs/",pages:[]};
 const sidebar=(active="")=>`<aside class="guide-index"><h2>Documentation</h2><label for="docSearch">Find a topic</label><input id="docSearch" type="search" autocomplete="off"><nav id="guide-links" aria-label="Guides">${docs.map(d=>`<a data-kit-destination="docs" href="${safe(d.route)}"${active===d.route?' aria-current="page"':""}>${safe(d.title)}</a>`).join("")}</nav><div id="docSearchResults" aria-live="polite"></div></aside>`;
 const frame=(title,route,content)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title)} · ThermoKit</title><link rel="stylesheet" href="../shared/thermo.css"><link rel="stylesheet" href="../shared/typography.css"><link rel="stylesheet" href="../shared/site-nav.css"><link rel="stylesheet" href="../shared/reading.css"><link rel="stylesheet" href="../shared/guide.css"><link rel="alternate" type="application/json" href="agent-index.json" title="Agent document index"></head><body class="kit-home thermo-page" data-kit-page="docs"><a class="skip" href="#main">Skip to documentation</a><nav class="kit-site-nav" aria-label="Kit navigation"><a href="../" data-kit-destination="home">ThermoKit</a><a href="../#catalogue" data-kit-destination="home">Simulations</a><a href="index.html" data-kit-destination="docs">Documentation</a>${view}</nav><main class="guide-layout" id="main">${sidebar(route)}<article>${content}</article></main><footer class="guide-footer"><a data-kit-destination="home" href="../">ThermoKit</a><a href="agent-index.json">Agent index</a><a href="${repo}">Source repository</a></footer><script type="module" src="../shared/site-nav.mjs"></script><script type="module" src="../shared/guide.mjs"></script></body></html>`;
 mkdirSync(join(out,"docs/source"),{recursive:true});
 for (const d of docs) {
  const seen = new Map(), headings=[];
  const resolveLink=href=>{
   if(/^(?:https?:|mailto:|#)/i.test(href))return href;
   if(/^[a-z]+:/i.test(href)||href.startsWith("//"))throw Error(`Unsupported link ${href} in ${d.path}`);
   const [path,anchor=""]=href.split("#"),target=posix.normalize(posix.join(posix.dirname(d.path),path));
   if(target.startsWith("../"))throw Error(`Out of repository link ${href}`);
   const local=byPath.get(target);
   return (local||`${repo}/blob/${revision}/${target}`)+(anchor?"#"+anchor:"");
  };
  const marked=new Marked({gfm:true,breaks:false});
  marked.use({extensions:[
   {name:"displayMath",level:"block",start:src=>src.indexOf("$$"),tokenizer(src){const m=BLOCK.exec(src);if(m)return {type:"displayMath",raw:m[0],tex:m[1]}},renderer:t=>`<div class="math-scroll" tabindex="0" aria-label="Display equation">${math(t.tex,true)}</div>`},
   {name:"inlineMath",level:"inline",start:src=>src.indexOf("$"),tokenizer(src){const m=INLINE.exec(src);if(m)return {type:"inlineMath",raw:m[0],tex:m[1]??m[2]}},renderer:t=>math(t.tex,false)}
  ],renderer:{
   heading(t){const text=t.text||"",key=slug(text),n=seen.get(key)||0,id=n?key+"-"+n:key;seen.set(key,n+1);headings.push({title:text,id});return `<h${t.depth} id="${safe(id)}">${this.parser.parseInline(t.tokens)}</h${t.depth}>\n`},
   link(t){return `<a href="${safe(resolveLink(t.href))}">${this.parser.parseInline(t.tokens)}</a>`},
   image(t){return `<img src="${safe(resolveLink(t.href))}" alt="${safe(t.text)}" loading="lazy">`},
   code(t){if(t.lang==="math")return `<div class="math-scroll" tabindex="0" aria-label="Display equation">${math(t.text,true)}</div>`;return `<pre><code>${safe(t.text)}</code></pre>`},
   html(t){return safe(t.text||t.raw)}
  }});
  const rendered=marked.parse(d.source);
  const file=frame(d.title,d.route,rendered+`<p class="guide-source"><a href="source/${safe(basename(d.path))}">Authored Markdown</a></p>`);
  writeFileSync(join(out,"docs",d.route),file);
  writeFileSync(join(out,"docs/source",basename(d.path)),d.source);
  manifest.pages.push({human_route:d.route,html_sha256:hash(file),agent_route:"source/"+basename(d.path),source_path:d.path,source_sha256:hash(d.source),git_blob:blob(d.source),source_url:`${repo}/blob/${revision}/${d.path}`});
  index.push({title:d.title,route:d.route,headings});
 }
 writeFileSync(join(out,"docs/index.html"),frame("Documentation","",`<h1>ThermoKit documentation</h1><p>Source-linked guides and mathematical models.</p><ul>${docs.map(d=>`<li><a data-kit-destination="docs" href="${safe(d.route)}">${safe(d.title)}</a></li>`).join("")}</ul><p><a href="${repo}/tree/${revision}/docs">Additional native source documentation</a></p>`));
 writeFileSync(join(out,"docs/agent-index.json"),JSON.stringify(manifest,null,2)+"\n");
 writeFileSync(join(out,"docs/search-index.json"),JSON.stringify(index)+"\n");
 console.log(`Documentation: ${docs.length} source-compiled guides, ${index.flatMap(x=>x.headings).length} headings`);
}
