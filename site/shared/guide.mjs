const search=document.querySelector("#docSearch"),results=document.querySelector("#docSearchResults");
let index=[];
if(search&&results){
 fetch(new URL("../docs/search-index.json",import.meta.url)).then(r=>r.json()).then(data=>index=data).catch(()=>{});
 search.addEventListener("input",()=>{
  const q=search.value.trim().toLowerCase();results.replaceChildren();if(!q)return;
  for(const page of index){
   for(const heading of [{title:page.title,id:""},...page.headings]){
    if(!heading.title.toLowerCase().includes(q))continue;
    const a=document.createElement("a");a.href=page.route+(heading.id?"#"+encodeURIComponent(heading.id):"");
    a.dataset.kitDestination="docs";a.textContent=page.title+" · "+heading.title;results.append(a);
   }
  }
  if(!results.children.length)results.textContent="No matching headings.";
 });
}
