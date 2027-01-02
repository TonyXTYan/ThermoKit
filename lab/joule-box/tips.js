// Cards that explain a control to whoever points at it or reaches it with the keyboard. This knows nothing of any lab, so that it can move into a shared set.
//
//   tips(root, of)     `of(key)` gives the words for an element with data-tip="key", as { title, text, more }, or nothing. An element in a row of controls may have
//                      its data-tip on the label: then the whole label explains, and so does the control while it has the focus
//
// With a mouse a card comes after a short rest, and at once for the next element. It stands beside the column that the element is in, hears no pointer, and goes as soon as
// the pointer leaves, so it is never over a picture that somebody draws in. Escape closes it. With a finger there is no pointing: a lab shows those words in a place of its own.

const WAIT = 350, AGAIN = 400, GAP = 8;

/** Where a card of `size` goes, for an element at `it` in a column at `column`, in a window of `room`. All have left, top, width and height. Beside the column where there is room, or else under or over the element. */
export function beside(it, column, size, room) {
  const clip = (n, most) => Math.max(GAP, Math.min(n, most - GAP)), right = column.left + column.width, top = clip(it.top + it.height / 2 - Math.min(size.height / 2, 40), room.height - size.height);
  const sides = [[right + GAP, right + GAP + size.width <= room.width - GAP], [column.left - GAP - size.width, column.left - GAP - size.width >= GAP]];
  const near = (column.left + column.width / 2 > room.width / 2 ? sides.reverse() : sides).find(([, fits]) => fits);
  if (near) return { left: near[0], top };
  const left = clip(it.left + it.width / 2 - size.width / 2, room.width - size.width), under = it.top + it.height + GAP;
  return { left, top: under + size.height <= room.height - GAP ? under : clip(it.top - GAP - size.height, room.height - size.height) };
}

export function tips(root, of, { columns = ".panel, .lab-tools" } = {}) {
  const card = Object.assign(document.createElement("div"), { className: "tip", id: "tip", hidden: true });
  card.setAttribute("role", "tooltip");
  root.append(card);
  let shown = null, timer = 0, left = -Infinity;
  const keyed = (at) => at?.closest?.("[data-tip]") ?? null;
  /** The element that explains a control: itself, or the label of its row. */
  const told = (at) => keyed(at) ?? at?.closest?.(".control, .pick, fieldset")?.querySelector("[data-tip]") ?? null;
  const hide = () => {
    clearTimeout(timer);
    if (!shown) return;
    shown.control.removeAttribute("aria-describedby");
    shown = null; card.hidden = true; left = performance.now();
  };
  const show = (it, control = it) => {
    const words = of(it.dataset.tip);
    if (shown?.it === it) return;
    hide();
    if (!words) return;
    card.replaceChildren(...[["b", words.title], ["p", words.text], ["p", words.more]].filter(([, its]) => its).map(([tag, its]) => Object.assign(document.createElement(tag), { textContent: its })));
    card.hidden = false;
    const at = it.getBoundingClientRect(), to = beside(at, (it.closest(columns) ?? it).getBoundingClientRect(), { width: card.offsetWidth, height: card.offsetHeight }, { width: document.documentElement.clientWidth, height: innerHeight });
    card.style.left = `${to.left}px`; card.style.top = `${to.top}px`;
    control.setAttribute("aria-describedby", card.id);
    shown = { it, control };
  };
  root.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const it = keyed(e.target);
    if (!it) { hide(); return; }
    clearTimeout(timer);
    if (shown || performance.now() - left < AGAIN) show(it); else timer = setTimeout(show, WAIT, it);
  });
  root.addEventListener("pointerleave", hide);
  root.addEventListener("focusin", (e) => { const it = e.target.matches(":focus-visible") ? told(e.target) : null; if (it) show(it, e.target); else hide(); });
  root.addEventListener("focusout", hide);
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && shown) { e.stopPropagation(); hide(); } }, true);
  addEventListener("scroll", hide, { passive: true, capture: true });
  return { hide };
}
