import { press, onPick } from "./choices.js";

// Playback speed: a few presets and a box for any other. `current()` gives the speeds of
// the open lab, or nothing where it has none:
//   { now, choices, names, least, most, says(x) }, where `now` is the one that counts.
export const within = ({ least, most }, x) => Math.min(most,Math.max(least,x));
export function paceControl(box, current) {
  const buttons = [...box.querySelectorAll("button")], own = box.querySelector("input");
  function show() {
    const pace = current();
    box.hidden = !pace;
    if (!pace) return;
    const chosen = !pace.choices.includes(pace.now);
    buttons.forEach((button,i) => {
      button.value = pace.choices[i];
      button.textContent = pace.names[i];
      button.title = pace.says(pace.choices[i]);
    });
    press(box,pace.now);
    own.min = pace.least;
    own.max = pace.most;
    own.parentElement.title = `Your own speed, from ${pace.least} to ${pace.most} times`;
    own.parentElement.classList.toggle("chosen",chosen);
    if (document.activeElement !== own) own.value = chosen ? pace.now : "";
  }
  onPick(box,value => { current().now = Number(value); show(); });
  // Follow the typing where it makes sense, and tidy up afterwards.
  own.oninput = () => {
    const pace = current(), value = own.valueAsNumber;
    if (value>=pace.least && value<=pace.most) pace.now = value;
    show();
  };
  own.onchange = () => {
    const pace = current(), value = own.valueAsNumber;
    if (Number.isFinite(value)) pace.now = within(pace,value);
    own.value = pace.now;
    show();
  };
  own.onblur = show;
  return show;
}
