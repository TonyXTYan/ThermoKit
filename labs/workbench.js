// Local adapter for the provisional Physics Kits workbench. These keys
// describe the page only. Never pass them to a model or its clock.
const choices = {
  layout:["workbench","plain"], theme:["dark","light","system","contrast"],
  canvas:["match","dark","light"], panel:["auto","left","right","hidden"],
  dock:["auto","left","right"], largeText:["0","1"],
  rate:["auto","30","60","full"], meter:["0","1"], blur:["short","long","off"], hdr:["1","0"],
};
const storageKey = "thermokit.view";
const $ = selector => document.querySelector(selector);

function resolve(source, prior = {}) {
  const result = {};
  for (const [key,allowed] of Object.entries(choices)) {
    const value = source.get(key);
    result[key] = allowed.includes(value) ? value : prior[key] ?? allowed[0];
  }
  if (result.panel !== "hidden") result.dock = result.panel;
  return result;
}

function saved() {
  try { return resolve(new URLSearchParams(localStorage.getItem(storageKey) || "")); }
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
    box.style.setProperty("--anchor-gap", document.documentElement.clientWidth-right+"px");
    box.style.top = bottom+6+"px";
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
  new ResizeObserver(()=>{ if (isOpen()) place(); }).observe($(".lab-bar, .labbar"));
  window.addEventListener("resize",()=>{ if (isOpen()) place(); });
  return close;
}

export function installWorkbench(redraw, freshLink) {
  const root = document.documentElement;
  const view = $("#view-menu"), show = $("#show-panel");
  const closeView = menu("view"), closeExport = menu("export");
  const device = matchMedia("(prefers-color-scheme: light)");
  let state = saved(), embedded = false;
  // How fast to draw belongs to the device, so links leave it out.
  function write(params, link=true) {
    for (const [key,value] of Object.entries(state)) {
      if (link && ["rate","meter","blur","hdr"].includes(key) || key==="dock" && state.panel!=="hidden") params.delete(key);
      else params.set(key,value);
    }
    return params;
  }
  function apply() {
    const {layout,theme,canvas,panel,largeText,rate,meter,blur,hdr} = state;
    root.dataset.look = layout==="plain" ? "academic" : "modern"; // tools/pages/academic.css has what that changes, and nothing moves
    root.dataset.theme = theme==="light" || (theme==="system" && device.matches) ? "light" : "dark";
    root.dataset.contrast = String(theme==="contrast");
    root.dataset.panel = panel;
    root.dataset.largeText = String(largeText==="1");
    root.dataset.dock = panel==="auto" ? "left" : panel;
    $(".column").hidden = panel==="hidden";
    if (show) show.hidden = panel!=="hidden";
    for (const input of view.querySelectorAll('input[type=radio]')) input.checked = input.value===state[input.name];
    $("#canvas-mode").value = canvas;
    $("#large-text").checked = largeText==="1";
    root.dataset.rate = rate;
    $("#frame-rate").value = rate;
    root.dataset.blur = blur;
    root.dataset.hdr = hdr;
    $("#hdr").checked = hdr==="1";
    $("#motion-blur").value = blur;
    $("#show-meter").checked = meter==="1";
    $("#meter").hidden = meter!=="1";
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
    state = resolve(params,resolve(new URLSearchParams(location.search),base));
    // Embedded labs have no toolbar from which to restore a hidden panel.
    if (embed) state.panel = state.dock;
    embedded = embed;
    apply();
  }
  function change(key,value) {
    state = resolve(new URLSearchParams({[key]:value}),state);
    apply();
    const [lab,query] = location.hash.slice(1).split("?");
    const url = new URL(location.href);
    url.hash = (lab || "ideal-gas")+"?"+write(new URLSearchParams(query));
    try { history.replaceState(history.state,"",url); } catch { /* Sandboxed local files. */ }
    try { localStorage.setItem(storageKey,write(new URLSearchParams(),false).toString()); } catch { /* Private browsing. */ }
    if (key==="theme" || key==="canvas") redraw();
  }
  device.addEventListener("change",() => { if (state.theme==="system") { apply(); redraw(); } });
  // The menu behind the circle, where the page has it: tools/pages/view.js
  globalThis.viewChoices = {
    get:name => name==="look" ? root.dataset.look : state.theme,
    set:(name,value) => name==="look" ? change("layout",value==="academic" ? "plain" : "workbench") : change("theme",value),
  };
  view.onchange = ({target}) => {
    change(target.name, target.type==="checkbox" ? (target.checked ? "1" : "0") : target.value);
  };
  // The bar on the hosted site has its own button for this: tools/pages/lab.js
  if (show) show.onclick = () => {
    change("panel",state.dock);
    $("#view-options").focus({preventScroll:true});
  };
  function address() {
    const url = freshLink();
    const [lab,query] = url.hash.slice(1).split("?");
    url.hash = lab+"?"+write(new URLSearchParams(query));
    return url;
  }
  dispatchEvent(new CustomEvent("lab-ready",{detail:{url:address, side:() => change("panel",state.panel==="hidden" ? state.dock : "hidden")}}));
  $("#share-settings").onclick = async () => {
    const field = $("#settings-url"), status = $("#copy-status");
    const url = address();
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
  return {open,write,closeExport};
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
