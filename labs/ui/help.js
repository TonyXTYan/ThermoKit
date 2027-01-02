// Where a tip goes: beside the panel where there is room, otherwise under the setting
// or over it. Everything is in pixels of the window.
export function tipPlace(at, [w,h], [width,height], edge = 8) {
  const right = at.right+14+w<width, left = at.left-14-w>0;
  const x = right ? at.right+14 : left ? at.left-14-w : Math.max(edge,Math.min(width-w-edge,at.left));
  const y = right || left ? at.top : at.bottom+edge+h<height ? at.bottom+edge : at.top-h-edge;
  return [x,Math.max(edge,Math.min(height-h-edge,y))];
}

// What a setting or a reading means, beside it while the pointer or the keyboard is on it.
// A tap on its name shows the same on a touch screen. `words` takes what stands in
// data-help and gives HTML, or nothing where there is no help.
export function hoverHelp(panel, tip, words) {
  let of = null, timer = 0;
  const under = event => event.target.closest?.("[data-help]");
  function hide() {
    clearTimeout(timer);
    of?.querySelector("[aria-describedby=tip]")?.removeAttribute("aria-describedby");
    of = null;
    tip.hidden = true;
  }
  function show(control) {
    const text = words(control.dataset.help);
    if (!text || control.hidden) return;
    hide();
    of = control;
    tip.innerHTML = text;
    tip.hidden = false;
    control.querySelector("input,button,select")?.setAttribute("aria-describedby","tip");
    const [x,y] = tipPlace(control.getBoundingClientRect(),[tip.offsetWidth,tip.offsetHeight],[innerWidth,innerHeight]);
    tip.style.left = x+"px";
    tip.style.top = y+"px";
  }
  panel.addEventListener("pointerover",event => {
    // A button to hold shows what it does in the picture, so leave that in sight.
    if (event.target.closest("[data-hold],[data-quiet]")) return hide();
    const control = event.pointerType === "mouse" && under(event);
    if (!control || control === of) return;
    clearTimeout(timer);
    timer = setTimeout(() => show(control),tip.hidden ? 350 : 60);
  });
  panel.addEventListener("pointerleave",hide);
  panel.addEventListener("focusin",event => { if (event.target.matches(":focus-visible") && under(event)) show(under(event)); });
  panel.addEventListener("focusout",hide);
  panel.addEventListener("click",event => {
    // The name of a setting, which on a touch screen has nothing else to do.
    const control = event.target.closest(".control>div:first-child>:is(label,span),[data-help]>dd") && under(event);
    if (control) setTimeout(() => show(control));
  });
  addEventListener("keydown",event => { if (event.key === "Escape") hide(); });
  addEventListener("pointerdown",event => { if (!panel.contains(event.target)) hide(); });
  addEventListener("scroll",hide,{passive:true});
  return { hide };
}
