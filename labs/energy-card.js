import { chart } from "./chart.js";
import { chamber } from "./chamber.js";

// One picture with the cylinder and its plot, for the card in the gallery and for clips.
// It is read at the size of a stamp, so it has no numbers, gauge or scale.
export function energyCard(frame) {
  return `<g class="energy-card"><g transform="translate(-118 -22) scale(.95)">${chamber({ ...frame, camera: undefined, labels: [], card: true }, false)}</g>
    <g class="card-plot" transform="translate(206 6) scale(.6 .96)">${chart(frame).replace(/<text[\s\S]*?<\/text>/g, "")}</g></g>`;
}
