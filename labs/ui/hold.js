// Buttons that work for as long as they are held. Both kinds capture the pointer, so that
// a redraw under the finger does not end the press.

// Again and again: `begin()` gives the step, which says whether there is more to do. The
// first wait is longer, so that a tap does one step. Sliding off the button ends it.
let repeating = 0;
export const stopRepeating = () => clearTimeout(repeating);
export function repeatWhileHeld(button, begin, { first = 360, next = 95 } = {}) {
  button.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || button.disabled) return;
    button.setPointerCapture(event.pointerId);
    const act = begin();
    const again = wait => { act(); if (!button.disabled) repeating = setTimeout(() => again(next),wait); };
    again(first);
  };
  button.onpointermove = event => {
    if (!button.hasPointerCapture(event.pointerId)) return;
    const at = button.getBoundingClientRect();
    if (event.clientX<at.left || event.clientX>at.right || event.clientY<at.top || event.clientY>at.bottom) stopRepeating();
  };
  button.onpointerup = button.onpointercancel = button.onlostpointercapture = stopRepeating;
  button.oncontextmenu = event => event.preventDefault();
  // Keyboard and assistive activation do not produce a pointerdown.
  button.onclick = event => { if (event.detail === 0) begin()(); };
}
export function stopRepeatingElsewhere() {
  for (const name of ["pointerdown","keydown"]) addEventListener(name,stopRepeating,true);
  addEventListener("blur",stopRepeating);
  document.addEventListener("visibilitychange",stopRepeating);
}

// On and off: `press(button)` when it goes down and `release(id)` when it comes up, for
// every button with data-hold in `panel`, also those written later.
export function whileHeld(panel, { press, release, held }) {
  const of = event => event.target.closest("[data-hold]");
  panel.addEventListener("pointerdown",event => {
    const button = of(event);
    if (!button || event.button) return;
    button.setPointerCapture(event.pointerId);
    press(button);
  });
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) panel.addEventListener(name,event => { if (event.target.id) release(event.target.id); });
  panel.addEventListener("contextmenu",event => { if (of(event)) event.preventDefault(); });
  panel.addEventListener("keydown",event => {
    const button = of(event);
    if (!button || ![" ","Enter"].includes(event.key)) return;
    event.preventDefault();
    if (!held(button.id)) press(button);
  });
  for (const name of ["keyup","focusout"]) panel.addEventListener(name,event => release(event.target.id));
}
