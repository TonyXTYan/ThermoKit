const original=document.querySelector("#native-offline"),related=document.querySelector("#kit-related");
let rows=[];
function refresh(){
 if(original){const u=new URL("../native/",location.href);u.search=location.search;u.hash=location.hash;original.href=u.href}
 if(!related||!rows.length)return;
 const current=location.hash.slice(1).split("?")[0]||"ideal-gas";
 const row=rows.find(x=>x.id===current);const others=rows.filter(x=>x.id!==current);
 const picks=others.sort((a,b)=>Number(row?.topic===b.topic)-Number(row?.topic===a.topic)).slice(0,3);
 const links=picks.map(x=>{const a=document.createElement("a"),url=new URL("../lab/",location.href);url.search=location.search;url.hash=x.id;a.href=url.href;a.textContent=x.title;return a});
 related.querySelector("div").replaceChildren(...links);related.hidden=!links.length;
}
if(related)fetch("../catalogue-data.json").then(r=>r.json()).then(data=>{rows=data;refresh()}).catch(()=>{});
addEventListener("hashchange",refresh);addEventListener("pageshow",refresh);document.addEventListener("change",refresh);original?.addEventListener("click",refresh);refresh();
