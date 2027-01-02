// A line at the foot of the page that says what just happened, with one button at most.
// It goes by itself unless `stays()`.
export function newsLine(box, stays = () => false) {
  let quiet = 0;
  return function tell(words, button, press) {
    clearTimeout(quiet);
    const it = box.querySelector("button");
    box.hidden = !words;
    box.querySelector("span").textContent = words;
    it.hidden = !button;
    it.textContent = button ?? "";
    it.onclick = press ?? null;
    if (words && !stays()) quiet = setTimeout(() => { box.hidden = true; },button ? 12000 : 4000);
  };
}
