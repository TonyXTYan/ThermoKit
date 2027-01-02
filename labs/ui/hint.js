// A bubble that says what to press first. The reader can close it, and then it stays away.
export const hintMarkup = (words = "") => `<span>${words}</span><button type="button" aria-label="Hide this hint">×</button>`;
export function hint(find) {
  let closed = false;
  addEventListener("click",event => {
    const box = find();
    if (!box?.contains(event.target) || !event.target.closest("button")) return;
    closed = true;
    box.hidden = true;
  });
  return {
    get closed() { return closed; },
    // `words` may be left out where the bubble always says the same.
    show(on, words) {
      const box = find(), show = on && !closed;
      if (!box) return;
      if (show && words && box.firstElementChild.textContent !== words) box.firstElementChild.textContent = words;
      if (box.hidden === show) box.hidden = !show;
    },
  };
}
