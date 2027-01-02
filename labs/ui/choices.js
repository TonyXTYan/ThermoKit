// A few things to pick from. One of them: a row of buttons, where the picked one is
// pressed. Any of them together: a row of tick boxes.
export const buttonsOf = options => options.map(([value,name,title]) =>
  `<button value="${value}"${title ? ` title="${title}"` : ""}>${name}</button>`).join("");
// The same as a menu, for what has too many names for a row.
export const optionsOf = options => options.map(([value,name]) => `<option value="${value}">${name}</option>`).join("");
export function press(group, value) {
  for (const button of group.querySelectorAll("button")) button.setAttribute("aria-pressed",String(String(button.value) === String(value)));
}
// One listener for the whole row, so that its buttons can be written anew.
export function onPick(group, pick) {
  group.addEventListener("click",event => {
    const button = event.target.closest("button");
    if (button && !button.disabled) pick(button.value,button);
  });
}

export const ticksOf = options => options.map(([value,name]) => `<label><input type="checkbox" value="${value}"> ${name}</label>`).join("");
export function setTicks(group, values) {
  for (const box of group.querySelectorAll("input")) box.checked = values.includes(box.value);
}
export function onTick(group, pick) {
  group.addEventListener("change",() => pick([...group.querySelectorAll("input")].filter(box => box.checked).map(box => box.value)));
}
