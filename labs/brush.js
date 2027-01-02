// Heat, cool or move particles by hand. Distances are in the units of the diagram.
import { places } from "../js/mixing.js";
import { see } from "../js/flight.js";

const widths = {one:16,small:30,large:70,all:Infinity};

/** The particles under the brush, and where all of them show. With `one` that is the nearest only. */
export function under(frame,x,y,width) {
  const at = places(frame), n = at.u.length, who = [];
  let near = widths[width];
  for (let i=0;i<n;i++) {
    const [p,q] = frame.lens ? see(frame.lens,at.u[i],at.v[i],at.w[i]) : [33+444*at.u[i],45+222*at.v[i]];
    const r = Math.hypot(p-x,q-y);
    if (r>near) continue;
    if (width==="one") { near = r; who[0] = i; }
    else who.push(i);
  }
  return {who,at};
}
/** How far u, v and w change for a step across the picture. */
export function step(lens,dx,dy) {
  if (!lens) return [dx/444,dy/222,0];
  const [,,xu,xv,xw,yu,yv,yw] = lens, size = xu*xu+4*xv*xv+4*xw*xw;
  return [(dx*xu+dy*yu)/size,4*(dx*xv+dy*yv)/size,4*(dx*xw+dy*yw)/size];
}

const $ = selector => document.querySelector(selector);
export function touchInput(stage,current,redraw,changed) {
  const ring = $("#brush-ring"), size = $("#touch-size"), buttons = [...document.querySelectorAll("#touch button")];
  let tool = "", held, timer;
  const inside = v => Math.min(1,Math.max(0,v));
  const point = e => { const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.getScreenCTM().inverse()); return [p.x,p.y]; };
  function pick(name) {
    tool = name;
    for (const b of buttons) b.setAttribute("aria-pressed",b.value===tool);
    stage.classList.toggle("brushing",!!tool);
    ring.hidden = true;
    changed();
  }
  for (const b of buttons) b.onclick = () => pick(tool===b.value ? "" : b.value);
  function apply(change) {
    const {run} = current();
    if (!run.recording.touch(change)) return;
    run.seek(run.t);
    redraw();
  }
  function warm(x,y) {
    const {who} = under(current().frame(),x,y,size.value);
    if (who.length) apply({who,by:tool==="heat" ? 1.04 : 1/1.04});
  }
  function carry(grab,x,y) {
    const {who,at,lens} = grab, move = step(lens,x-grab.x,y-grab.y);
    const to = Object.fromEntries(["u","v","w"].filter(k=>at[k]).map((k,n)=>[k,who.map(i=>inside(at[k][i]+move[n]))]));
    if (who.length) apply({who,to});
  }
  const grab = (x,y) => { const frame = current().frame(); return {...under(frame,x,y,size.value),lens:frame.lens,x,y}; };
  function follow(e) {
    const wide = widths[size.value], m = stage.getScreenCTM(), home = ring.parentNode.getBoundingClientRect();
    ring.hidden = !tool || e.pointerType==="touch" && !held || !Number.isFinite(wide);
    Object.assign(ring.style,{left:e.clientX-home.left+"px",top:e.clientY-home.top+"px",width:2*wide*m.a+"px",height:2*wide*m.a+"px"});
  }
  function release() {
    clearInterval(timer);
    held = undefined;
    ring.classList.remove("down");
  }
  stage.addEventListener("pointerdown",e=>{
    if (!tool || !e.isPrimary || e.button!==0) return;
    const [x,y] = point(e);
    stage.setPointerCapture(e.pointerId);
    held = {id:e.pointerId,run:current().run,x,y,...(tool==="move" && {grab:grab(x,y)})};
    ring.classList.add("down");
    follow(e);
    if (tool==="move") return;
    warm(x,y);
    timer = setInterval(()=>held?.run===current().run ? warm(held.x,held.y) : release(),60);
  });
  // A press with the mouse should not put the keyboard's frame around the picture.
  stage.addEventListener("mousedown",e=>{ if (tool) e.preventDefault(); });
  stage.addEventListener("pointermove",e=>{
    if (tool) follow(e);
    if (held?.id!==e.pointerId || held.run!==current().run) return;
    [held.x,held.y] = point(e);
    if (held.grab) carry(held.grab,held.x,held.y);
  });
  stage.addEventListener("pointerleave",()=>{ if (!held) ring.hidden = true; });
  for (const name of ["lostpointercapture","pointercancel"]) stage.addEventListener(name,release);
  // From the keyboard the brush is in the middle of the picture.
  stage.addEventListener("keydown",e=>{
    const way = {ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];
    if (!tool || !(tool==="move" ? way : e.key==="Enter" || e.key===" ")) return;
    e.preventDefault();
    if (way) carry(grab(255,156),255+way[0],156+way[1]);
    else warm(255,156);
  });
  return {
    get tool() { return tool; },
    drop() { release(); pick(""); },
    /** Time stands still while particles are in hand. */
    holding:run => !!held?.grab && held.run===run,
  };
}
