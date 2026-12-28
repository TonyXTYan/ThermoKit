// Local adapter for the provisional Physics Kits workbench. These keys
// describe the page only. Never pass them to a model or its clock.
const choices = {
  layout:["workbench","plain"], theme:["system","dark","light","contrast"],
  canvas:["match","dark","light"], panel:["auto","left","right","hidden"],
  dock:["auto","left","right"], readingSize:["100","90","120","140","160"], readingMotion:["system","reduce","full"],
};
const storageKey = "thermokit.view";
const $ = selector => document.querySelector(selector);

function resolve(source, prior = {}) {
  const result = {};
  for (const [key,allowed] of Object.entries(choices)) {
    let value = source.get(key);
    if(key==="readingSize" && !allowed.includes(value) && source.has("largeText")) value=source.get("largeText")==="1"?"120":source.get("largeText")==="0"?"100":null;
    result[key] = allowed.includes(value) ? value : prior[key] ?? allowed[0];
  }
  if (result.panel !== "hidden") result.dock = result.panel;
  return result;
}

function saved() {
  try {
    const native=resolve(new URLSearchParams(localStorage.getItem(storageKey)||""));
    const shared=JSON.parse(localStorage.getItem("physics-doc-reading-v1")||"{}")||{};
    return resolve(new URLSearchParams({readingSize:shared.size,readingMotion:shared.motion}),native);
  }
  catch { return resolve(new URLSearchParams()); }
}

// Place against the trigger, outside the grid that sizes the two SVGs.
// Native popovers supply top-layer stacking, Escape and light dismissal.
function menu(name) {
  const button = $("#"+name+"-options"), box = $("#"+name+"-menu");
  const done = $("#"+name+"-done");
  const native = typeof box.showPopover === "function";
  const isOpen = () => native ? box.matches(":popover-open") : !box.hidden;
  function place() {
    const {right,bottom} = button.getBoundingClientRect();
    const viewport=window.visualViewport;
    const x=viewport?.offsetLeft??0, y=viewport?.offsetTop??0;
    const width=viewport?.width??document.documentElement.clientWidth;
    const height=viewport?.height??document.documentElement.clientHeight;
    const margin=8, panelWidth=Math.max(0,Math.min(366,width-2*margin));
    const left=Math.max(x+margin,Math.min(right-panelWidth,x+width-margin-panelWidth));
    // Prefer the trigger's lower edge. If the wrapped toolbar or keyboard
    // leaves too little room, overlap it rather than putting Done offscreen.
    const usable=Math.max(0,height-2*margin);
    const reserve=Math.min(180,usable);
    const top=Math.max(y+margin,Math.min(bottom+6,y+height-margin-reserve));
    Object.assign(box.style,{left:left+"px",right:"auto",top:top+"px",width:panelWidth+"px",maxHeight:Math.max(0,y+height-margin-top)+"px"});
  }
  function close(restore = true) {
    if (!isOpen()) return;
    if (native) box.hidePopover();
    else {
      box.hidden = true;
      button.setAttribute("aria-expanded","false");
    }
    if (restore) button.focus({preventScroll:true});
  }
  function prepare() {
    place();
    box.scrollTop = 0;
    if (name==="export") {
      $("#settings-url").hidden = true;
      $("#copy-status").textContent = "";
    }
  }
  if (native) {
    box.addEventListener("beforetoggle",e=>{ if (e.newState==="open") prepare(); });
  } else {
    box.hidden = true;
    button.setAttribute("aria-expanded","false");
    button.onclick = () => {
      if (isOpen()) return close();
      prepare();
      box.hidden = false;
      button.setAttribute("aria-expanded","true");
      box.querySelector("input:checked,button").focus();
    };
    document.addEventListener("click", e=>{
      if (!button.contains(e.target) && !box.contains(e.target)) close(false);
    });
    document.addEventListener("keydown", e=>{ if (e.key==="Escape") close(); });
  }
  done.onclick = () => close();
  new ResizeObserver(()=>{ if (isOpen()) place(); }).observe($(".lab-bar"));
  const reposition=()=>{if(isOpen())place();};
  window.addEventListener("resize",reposition);
  window.addEventListener("scroll",reposition,{passive:true});
  window.visualViewport?.addEventListener("resize",reposition);
  window.visualViewport?.addEventListener("scroll",reposition,{passive:true});
  return close;
}

// One native Run stays in the lab. The optional second window is a presentation
// of its existing controls and readings, with no simulation bundle of its own.
function detachedPanel(source, onChange) {
  let other=null, mirror=null, timer=0, closing=false;
  let toTwin=new WeakMap(), toSource=new WeakMap();
  const active=()=>Boolean(other && !other.closed);
  const targetNode=node=>toSource.get(node);
  // Reconcile by native node identity, not HTML strings: native control nodes
  // survive ordinary render updates, and focused sliders survive mirror updates.
  function syncNode(node,twin,top=false){
    if(node.nodeType===3||node.nodeType===8){if(twin.nodeValue!==node.nodeValue)twin.nodeValue=node.nodeValue;return;}
    if(node.nodeType!==1)return;
    for(const attr of Array.from(twin.attributes)){
      if((top&&attr.name==="hidden")||!node.hasAttribute(attr.name))twin.removeAttribute(attr.name);
    }
    for(const attr of node.attributes){
      if(top&&attr.name==="hidden")continue;
      if(twin.getAttribute(attr.name)!==attr.value)twin.setAttribute(attr.name,attr.value);
    }
    let at=twin.firstChild;
    for(const child of node.childNodes){
      let copy=toTwin.get(child);
      if(!copy){copy=twin.ownerDocument.importNode(child,false);toTwin.set(child,copy);toSource.set(copy,child);}
      if(copy!==at)twin.insertBefore(copy,at);
      syncNode(child,copy);
      at=copy.nextSibling;
    }
    while(at){const next=at.nextSibling;at.remove();at=next;}
    if(node.matches("input,select,textarea,output")){
      // Keep in-progress numeric keyboard editing until commit/blur; the
      // authoritative value is still updated by every valid native input.
      const editing=twin===twin.ownerDocument.activeElement && twin.type==="number";
      if(!editing && "value" in twin && twin.value!==node.value)twin.value=node.value;
      if("checked" in twin && twin.checked!==node.checked)twin.checked=node.checked;
      if("indeterminate" in twin)twin.indeterminate=node.indeterminate;
      if("disabled" in twin)twin.disabled=node.disabled;
    }
  }
  function refresh(){
    if(!other)return;
    if(other.closed){close(false);return;}
    try{
      if(other.document!==mirror?.ownerDocument){close(false);return;}
      const roots=document.documentElement, target=other.document.documentElement;
      for(const key of ["layout","theme","contrast","largeText","fontSize","readingMotion"]){
        if(roots.dataset[key]===undefined)delete target.dataset[key];else target.dataset[key]=roots.dataset[key];
      }
      target.style.setProperty("--reading-scale",roots.style.getPropertyValue("--reading-scale"));
      other.document.title="Controls · "+document.title;
      other.document.querySelector(".detached-toolbar strong").textContent=document.title;
      syncNode(source,mirror,true);
    }catch{close(false);}
  }
  function close(focus=true){
    if(!other||closing)return;
    closing=true;
    const popup=other;other=null;mirror=null;clearInterval(timer);
    toTwin=new WeakMap();toSource=new WeakMap();
    onChange(false);
    try{if(!popup.closed)popup.close();}catch{}
    closing=false;
    if(focus){window.focus();$("#view-options").focus({preventScroll:true});}
  }
  function open(){
    if(active()){other.focus();return true;}
    const popup=window.open("","_blank","popup,width=460,height=850");
    if(!popup)return false;
    other=popup;
    try{
      const page=popup.document;
      page.documentElement.lang=document.documentElement.lang||"en";
      for(const style of document.querySelectorAll('head style,head link[rel="stylesheet"]')){
        const copy=page.importNode(style,true);if(style.href)copy.href=style.href;page.head.append(copy);
      }
      page.body.className="detached-panel";
      const header=page.createElement("header");header.className="detached-toolbar";
      const title=page.createElement("strong"), back=page.createElement("button");
      back.type="button";back.textContent="Return to lab";back.onclick=()=>close();
      header.append(title,back);page.body.append(header);
      mirror=page.importNode(source,false);mirror.removeAttribute("hidden");
      page.body.append(mirror);toTwin.set(source,mirror);toSource.set(mirror,source);
      const commit=(event)=>{
        const twin=event.target,node=targetNode(twin);
        if(!node||!source.contains(node)||!node.matches("input,select,textarea")||node.disabled)return;
        if("value" in twin)node.value=twin.value;
        if("checked" in twin)node.checked=twin.checked;
        node.dispatchEvent(new Event(event.type,{bubbles:true,cancelable:true}));
        refresh();
        if(event.type==="focusout"&&twin.value!==node.value)twin.value=node.value;
      };
      for(const type of ["input","change","focusout"])mirror.addEventListener(type,commit);
      mirror.addEventListener("pointerdown",event=>{
        const node=targetNode(event.target);if(node?.matches("input")&&source.contains(node)&&!node.disabled)
          node.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerType:event.pointerType,button:event.button}));
      });
      mirror.addEventListener("keydown",event=>{
        const twin=event.target,node=targetNode(twin);
        if(!node||!source.contains(node)||!node.matches("input,select,textarea"))return;
        const forwarded=new KeyboardEvent("keydown",{bubbles:true,cancelable:true,key:event.key,code:event.code,shiftKey:event.shiftKey,ctrlKey:event.ctrlKey,altKey:event.altKey,metaKey:event.metaKey});
        if(!node.dispatchEvent(forwarded)){event.preventDefault();refresh();}
        if(twin.type==="number"&&event.key==="Enter"){event.preventDefault();twin.blur();}
      });
      mirror.addEventListener("click",event=>{
        const twin=event.target.closest?.("button,a"),node=twin&&targetNode(twin);
        if(!node||!source.contains(node)||node.disabled)return;
        event.preventDefault();node.click();refresh();
        // Native navigation and dialogs belong to the original lab.
        if(node.matches("a,#credits"))window.focus();
      });
      popup.addEventListener("pagehide",()=>close(false),{once:true});
      onChange(true);refresh();
      // 8 Hz keeps readings live even when the lab is stationary, but does not
      // create a second simulation or mutate source DOM or its event listeners.
      timer=setInterval(refresh,125);
      popup.focus();return true;
    }catch{close(false);return false;}
  }
  window.addEventListener("pagehide",()=>close(false));
  return {open,close,refresh,active};
}

export function installWorkbench(redraw, freshLink, readingChanged=()=>{}) {
  const root = document.documentElement;
  const view = $("#view-menu"), show = $("#show-panel");
  const closeView = menu("view"), closeExport = menu("export");
  let state = saved(), embedded = false;
  const detach=$("#detach-panel"), returned=$("#return-panel"), status=$("#detach-status");
  const popup=detachedPanel($(".column"),isOpen=>{
    root.dataset.detached=String(isOpen);
    returned.hidden=!isOpen;
    show.hidden=isOpen||state.panel!=="hidden";
    detach.textContent=isOpen?"Return controls to lab":"Pop out controls";
    status.textContent="";
  });
  detach.onclick=()=>{
    if(popup.active()){popup.close();closeView();return;}
    if(popup.open())closeView(false);
    else status.textContent="The browser blocked the window. Allow pop-ups and try again.";
  };
  returned.onclick=()=>popup.close();
  const motionAllowed=()=>state.readingMotion==="full" || (state.readingMotion==="system"&&!matchMedia("(prefers-reduced-motion: reduce)").matches);
  function readingURL(url) {
    url.searchParams.set("readingSize",state.readingSize);
    url.searchParams.set("readingMotion",state.readingMotion);
  }
  function write(params) {
    params.delete("largeText");
    for (const [key,value] of Object.entries(state)) {
      if (key==="dock" && state.panel!=="hidden") params.delete(key);
      else params.set(key,value);
    }
    return params;
  }
  function apply() {
    const {layout,theme,canvas,panel,readingSize} = state;
    root.dataset.layout = layout;
    root.dataset.theme = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme === "light" ? "light" : "dark";
    root.dataset.contrast = String(theme==="contrast");
    root.dataset.panel = panel;
    root.dataset.largeText = String(Number(readingSize)>=120);
    root.dataset.fontSize = readingSize;
    root.dataset.readingMotion = motionAllowed()?"full":"reduce";
    root.style.setProperty("--reading-scale",String(Number(readingSize)/100));
    root.dataset.dock = panel==="auto" ? (layout==="plain" ? "right" : "left") : panel;
    $(".column").hidden = panel==="hidden";
    show.hidden = popup.active() || panel!=="hidden";
    popup.refresh();
    for (const input of view.querySelectorAll('input[type=radio]')) input.checked = input.value===state[input.name];
    $("#canvas-mode").value = canvas;
    for (const svg of [$("#stage"),$("#chart")]) {
      svg.dataset.theme = canvas==="match" ? root.dataset.theme : canvas;
      svg.dataset.contrast = String(canvas==="match" && theme==="contrast");
    }
  }
  function open(params) {
    closeView(false);
    closeExport(false);
    const embed = params.get("embed")==="1";
    const base = embed ? {} : embedded ? saved() : state;
    const search=new URLSearchParams(location.search);
    state = resolve(params,resolve(search,base));
    state = resolve(new URLSearchParams([...search].filter(([key])=>key==="readingSize"||key==="readingMotion")),state);
    // Embedded labs have no toolbar from which to restore a hidden panel.
    if (embed) {popup.close(false);state.panel = state.dock;}
    embedded = embed;
    apply();
    if(!embed) {
      const url=new URL(location.href);readingURL(url);
      try {if(url.href!==location.href)history.replaceState(history.state,"",url)}catch{}
    }
  }
  function change(key,value) {
    if(key==="panel" && popup.active())popup.close(false);
    state = resolve(new URLSearchParams({[key]:value}),state);
    apply();
    const [lab,query] = location.hash.slice(1).split("?");
    const url = new URL(location.href);
    url.hash = (lab || "ideal-gas")+"?"+write(new URLSearchParams(query));
    readingURL(url);
    try { history.replaceState(history.state,"",url); } catch { /* Sandboxed local files. */ }
    try { localStorage.setItem(storageKey,write(new URLSearchParams()).toString()); } catch { /* Private browsing. */ }
    if(key==="readingSize"||key==="readingMotion"){
      try{
        const shared=JSON.parse(localStorage.getItem("physics-doc-reading-v1")||"{}")||{};
        localStorage.setItem("physics-doc-reading-v1",JSON.stringify({...shared,size:state.readingSize,motion:state.readingMotion}));
      }catch{}
    }
    if(key==="readingMotion")readingChanged();
    if (key==="theme" || key==="canvas") redraw();
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if(state.theme==="system"){apply();redraw()} });
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",()=>{if(state.readingMotion==="system"){apply();readingChanged()}});
  view.onchange = ({target}) => {
    if(!Object.hasOwn(choices,target.name))return;
    change(target.name, target.type==="checkbox" ? (target.checked ? "1" : "0") : target.value);
  };
  show.onclick = () => {
    change("panel",state.dock);
    $("#view-options").focus({preventScroll:true});
  };
  $("#share-settings").onclick = async () => {
    const field = $("#settings-url"), status = $("#copy-status");
    const url = freshLink();
    const [lab,query] = url.hash.slice(1).split("?");
    url.hash = lab+"?"+write(new URLSearchParams(query));
    field.value = url.href;
    field.hidden = false;
    field.focus();
    field.select();
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = "Settings link copied.";
    } catch {
      status.textContent = "Copy the selected link.";
    }
  };
  return {open,write,closeExport,motionAllowed};
}

// Scientific values use tabular numerals. Status phrases and longer
// descriptions wrap separately from the labels they explain.
export function readingRoles() {
  for (const dd of document.querySelectorAll(".column dl:not(#readings) dd")) {
    const text = dd.textContent.trim();
    const role = /^[≈~<>≤≥+−-]?\s*([\d.,∞]|$)/.test(text) || text==="—" ? "number"
      : text.length>36 || text.split(/\s+/).length>6 ? "prose" : "status";
    if (dd.dataset.readingRole !== role) dd.dataset.readingRole = role;
  }
}
