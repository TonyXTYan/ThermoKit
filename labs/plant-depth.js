// The elliptical end faces and short offset edges show the projection.
// Hot and cold streams retain the colours of the flat diagrams.
const ink = "var(--ink)", soft = "var(--soft)", well = "var(--well)", side = "var(--trough)";
const fmt = n => Number(n.toFixed(2));
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");

export function vessel(radius, colour, contents) {
  return `<g class="plant-vessel">
    <path d="M-63 ${-radius}H63a8 ${radius} 0 0 1 0 ${2*radius}H-63Z" fill="${well}" stroke="currentColor" stroke-width="2.5"/>
    <path d="M-63 ${-radius}H63a8 ${radius} 0 0 1 0 ${2*radius}H-63Z" fill="${colour}" opacity=".1"/>
    ${contents}
    <ellipse cx="-63" rx="8" ry="${radius}" fill="${side}" stroke="currentColor" stroke-width="2.5"/>
  </g>`;
}

export const driveShaft = `<path class="plant-shaft" d="M65 158H482" stroke="${ink}" stroke-width="5"/>`;

// Three rows of vanes around one shaft. Each tip traces an ellipse.
export function axial(t, reverse) {
  const start = reverse ? 23 : 46, end = reverse ? 46 : 23;
  const body = `M-44 ${-start}L44 ${-end}a9 ${end} 0 0 1 0 ${2*end}L-44 ${start}Z`;
  return `<g class="plant-rotor">
    <path d="${body}" fill="${well}" stroke="currentColor" stroke-width="2.5"/>
    <g class="axial-blades">
      ${repeat(3, i => {
        const x = 24*(i-1), radius = start + (end-start)*(44+x)/88 - 7;
        return repeat(4, j => {
          const a = (t + j/4)*2*Math.PI + i*.35;
          const z = Math.sin(a), tip = fmt(x - .25*radius*z), y = fmt(radius*Math.cos(a));
          return `<path d="M${x-5} 0L${tip} ${y}h8L${x+5} 0Z" fill="${z > 0 ? soft : "var(--edge)"}"/>`;
        });
      })}
    </g>
    <ellipse cx="-44" rx="10" ry="${start}" fill="${side}" stroke="currentColor" stroke-width="2.5"/>
    <path d="M-44 0H51" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

export function impeller(t) {
  return `<g class="plant-rotor">
    <path d="M-23 -25L-10 -33A33 33 0 0 1 29 20L16 28Z" fill="${side}" stroke="${soft}" stroke-width="2"/>
    <g transform="translate(-4 2)">
      <circle r="34" stroke="currentColor" stroke-width="2.5" fill="${well}"/>
      <g transform="rotate(${fmt(t*360)})" fill="${soft}">
        ${repeat(4, i => `<path transform="rotate(${90*i})" d="M-5 3Q-7 17 9 25L4 4Z"/>`)}
      </g>
      <circle r="5" fill="${ink}"/>
    </g>
  </g>`;
}

export const needle = `<g class="throttle" stroke="currentColor" stroke-width="2.5">
    <path d="M0 -34V-25M0 25V34M0 0H37M37 -14V14" stroke-width="4"/>
    <path d="M-23 -25H23L0 0Z" fill="var(--accent)" fill-opacity=".3"/>
    <path d="M0 0L23 25a23 6 0 0 1 -46 0Z" fill="var(--blue)" fill-opacity=".3"/>
    <ellipse cy="-25" rx="23" ry="6" fill="${side}"/>
  </g>`;
