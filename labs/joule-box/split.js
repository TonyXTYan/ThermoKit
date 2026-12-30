// Where the controls stand. On a wide window the settings and the readings are on one side of the picture and the tools and the materials on the other.
// On a narrower one they are all in the panel on one side, and on a phone that is under the picture. The buttons that run the box are always right
// under the picture. The panel can change sides, as in the other labs of the kit. lab.css has the layouts.

export const WIDE = "(min-width: 1080px)";
export const SIDES = ["left", "right"];
/** The first of what a link and the memory of the browser say that is a side. The other labs of ThermoKit open with the panel on the left. */
export const sideOf = (...asked) => asked.find((it) => SIDES.includes(it)) ?? "left";

/** Move `time`, a part of the panel of `root`, under the picture, and `tools` to its other side while there is room for that. */
export function split(root, { scene, tools, time }) {
  const stage = root.querySelector(".stage"), wide = matchMedia(WIDE);
  const place = () => { if (wide.matches) time.after(tools); else scene.after(tools); };
  let was = 0;
  const measure = () => { // the picture gets the height that the buttons leave
    if (was !== (was = time.offsetHeight)) root.style.setProperty("--bar", `${was + 8}px`);
  };
  stage.after(time);
  place();
  wide.addEventListener("change", place);
  new ResizeObserver(measure).observe(time);
  measure();
}
