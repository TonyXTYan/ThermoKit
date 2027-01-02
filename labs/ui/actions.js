import { whileHeld } from "./hold.js";
import { hint, hintMarkup } from "./hint.js";

// The buttons of a machine that runs by itself: what hands can do to it now. `list()`
// gives [id, name, what it does, held], or nothing where the lab has none. `act(id, on)`
// does it. The buttons stay the same ones while it runs, so that a press is never lost.
export function actionBar(box, list, act) {
  const on = new Set(), of = id => "act-"+id;
  let made = "";
  const bubble = hint(() => box.querySelector(".hint"));
  const end = id => { if (on.delete(id)) act(id.slice(4),false); };
  whileHeld(box,{ press:button => { on.add(button.id); act(button.id.slice(4),true); }, release:end, held:id => on.has(id) });
  addEventListener("blur",() => { for (const id of [...on]) end(id); });
  box.addEventListener("click",event => {
    const button = event.target.closest("button[id]");
    if (button && !button.hasAttribute("data-hold")) act(button.id.slice(4),true);
  });
  // `words` go in a bubble over the first button.
  return function show(words = "") {
    const items = list() ?? [], key = items.map(([id]) => id).join();
    box.hidden = !items.length;
    if (made !== key) {
      made = key;
      for (const id of [...on]) end(id);
      box.innerHTML = items.map(([id,,,held]) => `<button id="${of(id)}" type="button"${held ? " data-hold" : ""}></button>`).join("")
        +(items.length ? `<span class="hint" role="status" hidden>${hintMarkup()}</span>` : "");
    }
    for (const [id,name,does] of items) {
      const button = document.getElementById(of(id));
      if (button.textContent !== name) button.textContent = name;
      if (button.title !== does) button.title = does;
    }
    bubble.show(!!words,words);
  };
}
