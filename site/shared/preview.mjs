// One native thumbnail owner, created only when the catalogue grants motion.
// No runtime is downloaded for reduced motion, a hidden page, or View.
const root=document.documentElement,cards=[...document.querySelectorAll("[data-thermo-preview]")];
const eligible=card=>!["radiation","phases"].includes(card.dataset.thermoPreview);
const visible=new Set(),reduced=matchMedia("(prefers-reduced-motion: reduce)");
let control=null,host=null,owner=null,epoch=0,theme="",pending=null;
const wanted=()=>root.dataset.catalogueMotion==="true"&&root.dataset.catalogueMenu!=="true"&&!document.hidden&&!reduced.matches;
function clear(){epoch++;control?.destroy?.();control=null;host?.remove();host=null;if(owner)owner.querySelector("img").hidden=false;owner=null;}
function load(){return pending??=(import("../thermokit-demos.js").then(()=>globalThis.ThermoKitDemos.components).catch(error=>{pending=null;throw error}));}
function update(){
 const nextTheme=root.dataset.theme==="dark"?"dark":"light";
 if(nextTheme!==theme){clear();theme=nextTheme;for(const card of cards)card.querySelector("img").src=card.dataset[theme];}
 const card=wanted()?cards.find(c=>visible.has(c)&&eligible(c)&&c.getClientRects().length):null;
 if(card===owner&&control)return;
 clear();if(!card)return;
 owner=card;const id=epoch;
 load().then(components=>{
  if(id!==epoch||!wanted()||owner!==card||!visible.has(card))return;
  host=document.createElement("span");host.className="live-thumb";host.setAttribute("aria-hidden","true");host.inert=true;card.append(host);
  try{control=components["thermokit-"+card.dataset.thermoPreview].mount(host,{theme,play:true},{width:510,height:314});card.querySelector("img").hidden=true}catch(error){clear();console.warn("Thumbnail fallback:",error.message)}
 }).catch(error=>{if(id===epoch)clear();console.warn("Thumbnail fallback:",error.message)});
}
const io=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting&&e.intersectionRatio>.08)visible.add(e.target);else visible.delete(e.target)}update()},{threshold:[0,.1]});
cards.forEach(c=>io.observe(c));addEventListener("qmkit-theme",update);addEventListener("physics-catalogue-motion",update);document.addEventListener("physics-kit-reading-change",update);document.addEventListener("visibilitychange",update);reduced.addEventListener("change",update);
addEventListener("pagehide",clear);update();
