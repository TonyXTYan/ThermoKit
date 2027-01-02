// Tools that a visitor picks up under the picture and holds to what is in it, such as a torch.
// `demo.hold` says which there are (`tools`, as [key, name]), what one at (x, y) would act on
// (`at(frame, x, y)`, null for nothing), where the keys A and B hold it (`spots(frame)`), and
// which other buttons stand in the row (`more(params)`, as [key, name, change]).
const beat = 60; // ms between two doses
let tool = "", place = null, pressed = false;
/** What is in the hand now, for the picture: its kind, where it is, and whether it is working. */
export const inHand = () => tool && place ? { kind:tool, x:place[0], y:place[1], on:pressed } : undefined;

/** `current()` gives { demo, params }, `frame()` the frame on the screen, `act(change)` does it. */
export function holdTools(svg, { current, frame, act, redraw, changed }) {
  const row = document.querySelector("#stat-tools");
  let timer = 0, last = 0, finger = null, key = "", shown = "", waiting = 0;
  const point = e => { const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x,p.y]; };
  const target = at => tool && at ? current().demo.hold?.at(frame(),...at) ?? null : null;
  // Many moves of the pointer in one picture need only one drawing.
  const draw = () => { waiting ||= requestAnimationFrame(() => { waiting = 0; if (tool || !place) redraw(); }); };
  function dose() {
    const now = performance.now(), dt = Math.min(.15,(now-last)/1000), what = target(place);
    last = now;
    if (what && act({ tool, dt, ...what })) return;
    draw();
  }
  function start() {
    if (pressed) return;
    pressed = true;
    last = performance.now()-beat;
    dose();
    timer = setInterval(dose,beat);
  }
  function stop() {
    clearInterval(timer);
    finger = null; key = "";
    if (!pressed) return;
    pressed = false;
    draw();
  }
  function pick(next) {
    stop();
    tool = next;
    place = null;
    svg.classList.toggle("holding",!!tool);
    for (const button of row.querySelectorAll("[data-tool]")) button.setAttribute("aria-pressed",button.dataset.tool===tool);
    changed();
    redraw();
  }
  svg.addEventListener("pointerdown",event => {
    if (!tool || !event.isPrimary || event.button!==0 || event.target.closest?.(Object.keys(current().demo.grab ?? {}).join(",") || "nothing") || !target(point(event))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    svg.setPointerCapture(event.pointerId);
    finger = event.pointerId;
    place = point(event);
    start();
  },true);
  svg.addEventListener("pointermove",event => {
    if (!tool || !event.isPrimary || finger===null && event.pointerType==="touch" || key) return;
    place = point(event);
    if (finger===event.pointerId) event.stopImmediatePropagation();
    draw();
  },true);
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) svg.addEventListener(name,event => {
    if (finger!==event.pointerId) return;
    event.stopImmediatePropagation();
    if (event.pointerType==="touch") place = null;
    stop();
  },true);
  svg.addEventListener("pointerleave",() => { if (!tool || finger!==null || key) return; place = null; draw(); });
  // A finger that heats does not scroll the page.
  svg.addEventListener("touchstart",event => { if (tool && event.touches.length===1 && target(point(event.touches[0]))) event.preventDefault(); },{ passive:false });
  // From the keyboard, A and B hold the tool to that body for as long as they are down.
  row.addEventListener("keydown",event => {
    const side = ["a","b"].indexOf(event.key.toLowerCase());
    if (event.key==="Escape" && tool) { event.stopPropagation(); return pick(""); }
    if (side<0 || !tool || event.repeat || key || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    place = current().demo.hold.spots(frame())[side];
    start();
    key = event.key.toLowerCase();
  });
  row.addEventListener("keyup",event => { if (key && event.key.toLowerCase()===key) { stop(); place = null; } });
  row.addEventListener("focusout",() => { if (key) { stop(); place = null; } });
  addEventListener("blur",stop);
  document.addEventListener("visibilitychange",stop);
  addEventListener("keydown",event => { if (event.key==="Escape" && tool && !document.querySelector("dialog[open]")) pick(""); });
  return {
    get busy() { return !!tool; },
    /** Write the row for this lab and these settings. It stays as it is while nothing changes. */
    show() {
      const { demo, params } = current(), { tools=[], more } = demo.hold ?? {}, extra = more?.(params) ?? [], now = demo.hold ? demo.name+[...tools,...extra].map(t => t[0]+t[1]) : "";
      if (now===shown) return;
      shown = now;
      const keep = tools.some(([k]) => k===tool) ? tool : "";
      const focused = row.contains(document.activeElement) ? document.activeElement.id : "";
      row.hidden = !demo.hold;
      row.replaceChildren(...[...tools,...extra].map(([id,name,change]) => {
        const button = document.createElement("button");
        Object.assign(button,{ id:"tool-"+id, type:"button", textContent:name });
        button.dataset.help = id;
        if (change) button.onclick = () => act(change);
        else { button.dataset.tool = id; button.setAttribute("aria-pressed",id===keep); button.onclick = () => pick(tool===id ? "" : id); }
        return button;
      }));
      if (focused) document.getElementById(focused)?.focus();
      // A tool stays behind with its lab. The page draws the new one itself.
      if (keep!==tool) { stop(); tool = ""; place = null; svg.classList.remove("holding"); }
    },
  };
}
