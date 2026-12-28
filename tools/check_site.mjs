import {readFileSync,existsSync,readdirSync,statSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const out=resolve(process.argv[2]||"_site"),sha=x=>createHash("sha256").update(x).digest("hex");
const read=p=>readFileSync(join(out,p),"utf8");
const manifest=JSON.parse(read("site-manifest.json"));
assert.equal(manifest.reviewed_labs,19);assert.equal(manifest.native_labs,23);
assert.equal(sha(readFileSync(join(out,"native/index.html"))),manifest.offline_sha256);
assert.equal(sha(readFileSync(join(out,"native/index.html"))),sha(readFileSync("dist/index.html")));
assert.equal(sha(readFileSync(join(out,"thermokit-demos.js"))),sha(readFileSync("dist/thermokit-demos.js")));
const home=read("index.html");assert.equal((home.match(/class="card"/g)||[]).length,19);
assert(!home.includes("/review/")&&!home.includes("chatgpt.site"));
assert(home.includes("location.replace(t.href)")&&home.includes('data-live-intro="tail"'));
assert(read("lab/index.html").includes('id="return-panel"')&&read("lab/index.html").includes('id="detach-panel"'));
const docs=JSON.parse(read("docs/agent-index.json"));let math=0;
for(const p of docs.pages){assert.equal(sha(read("docs/"+p.human_route)),p.html_sha256);assert.equal(sha(read("docs/"+p.agent_route)),p.source_sha256);math+=(read("docs/"+p.human_route).match(/<math\b/g)||[]).length}
assert.equal(docs.pages.length,9);assert(math>100);
let count=0;const root=new URL("https://example.invalid/ThermoKit/");
function walk(folder){for(const name of readdirSync(folder)){const p=join(folder,name);if(statSync(p).isDirectory())walk(p);else if(name.endsWith(".html")&&!/^(intro|native|lab)\//.test(p.slice(out.length+1))){
 const rel=p.slice(out.length+1),content=readFileSync(p,"utf8");for(const m of content.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(m[1].startsWith("data:")||m[1].startsWith("#"))continue;
  const url=new URL(m[1],new URL(rel,root));if(url.origin!==root.origin)continue;
  assert(url.pathname.startsWith(root.pathname),`Escaped kit mount: ${rel} ${url}`);
  const local=join(out,decodeURIComponent(url.pathname.slice(root.pathname.length)));
  assert(existsSync(local),`Broken local route: ${rel} ${m[1]}`);count++;
 }
}}}
walk(out);assert(count>100,"Expected local HTML route coverage");
console.log(`Site gate: 19 reviewed cards, 23 routes, 9 guides, ${math} MathML elements, ${count} local HTML references, exact native offline and TeXCast bundles.`);
