import { chart } from "./chart.js";
import { chamber } from "./chamber.js";

// One picture with the cylinder and its plot, for the card in the gallery and for clips.
// It is read at the size of a stamp, so it has no numbers, gauge or scale.
const across = .6, down = .96;
// The plot is squeezed to fit beside the cylinder. Its dots stay round.
const plot = frame => chart(frame).replace(/<text[\s\S]*?<\/text>/g, "")
  .replace(/<circle ([^>]*?)\br="([\d.]+)"/g, (_, more, r) => `<ellipse ${more}rx="${(.9 * r / across).toFixed(2)}" ry="${(.9 * r / down).toFixed(2)}"`);
export function energyCard(frame) {
  return `<g class="energy-card"><g transform="translate(-93 -22) scale(.95)">${chamber({ ...frame, camera: undefined, labels: [], card: true }, false)}</g>
    <g class="card-plot" transform="translate(206 6) scale(${across} ${down})">${plot(frame)}</g></g>`;
}
