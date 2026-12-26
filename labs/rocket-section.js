// A cutaway through the staged rocket. A short vertical axis on the
// projected circular rims lets us see the tops of the vessels and wheels.
const ink = "var(--ink)", edge = "var(--edge)", paper = "var(--paper)";
const soft = "var(--soft)", hot = "var(--accent)", well = "var(--well)";
const side = "var(--trough)";
const round = n => Number(n.toFixed(2));

function pump(x,t,colour) {
  const blades = Array.from({length:6},(_,i) =>
    `<path transform="rotate(${i*60})" d="M-4 4Q-6 10 9 16Q4 11 4 3Z"/>`).join("");
  return `<g transform="translate(${x} 34)" class="pump plant-rotor">
    <path d="M-14 -18l8 -4A23 23 0 0 1 22 14l-8 4Z" fill="${edge}" stroke="${edge}"/>
    <circle r="22" stroke="currentColor" stroke-width="1.8" fill="${side}"/>
    <circle r="18.6" fill="${well}" stroke="${paper}"/>
    <g transform="rotate(${round(t*360)})" fill="${colour}">${blades}</g>
    <circle r="4" fill="${ink}"/>
  </g>`;
}

function injector(y,r) {
  return `<ellipse cy="${y}" rx="${r}" ry="5" fill="${edge}" stroke="currentColor" stroke-width="1.5"/>`;
}

function preburner(x,t,colour) {
  return `<g class="preburner" transform="translate(${x} 105)">
    <path d="M-34 1H34V18Q34 22 14 30Q0 34 -14 30Q-34 22 -34 18Z" fill="${side}" stroke="currentColor" stroke-width="1.5"/>
    <path d="M-23 3H23V18L9 30H-9L-23 18Z" fill="${well}" stroke="${soft}"/>
    <path d="M-18 5Q-17 15 -7 20L-9 14Q-6 21 0 26Q6 21 9 14L7 20Q17 15 18 5Z"
      fill="${colour}" transform="scale(1 ${round(1+.08*Math.sin(12*Math.PI*t))})"/>
    ${injector(1,34)}
  </g>`;
}

function turbine(x,t) {
  // A turning diameter drawn on each projected rotor disc.
  const rows = [-10,0,10].map((y,i) => {
    const r = 13+5*i, angle = 2*Math.PI*t + i;
    const dx = round(r*Math.cos(angle)), dy = round(3*Math.sin(angle));
    return `<ellipse cy="${y}" rx="${r}" ry="3" fill="${side}" stroke="${soft}" stroke-width="1.4"/>
      <path d="M${-dx} ${y-dy}L${dx} ${y+dy}" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`;
  });
  return `<g class="turbine" transform="translate(${x} 169)">
    <path d="M-18 -17H18L33 16Q0 25 -33 16Z" fill="${side}" stroke="currentColor" stroke-width="1.5"/>
    <path d="M-13 -17H13L26 17Q0 22 -26 17Z" fill="${well}" stroke="${edge}"/>
    <g class="plant-rotor">${rows.join("")}</g>
    <rect x="-3" y="-17" width="6" height="34" fill="${edge}"/>
    <ellipse cy="-17" rx="18" ry="3" fill="${edge}" stroke="currentColor"/>
    <path d="M-32 16Q0 24 32 16" fill="none" stroke="${soft}" stroke-width="3"/>
  </g>`;
}

function chamber(t) {
  const exhaust = round(306+4*Math.sin(t*10*Math.PI));
  return `<g class="main-chamber" transform="translate(255 0)">
    <path d="M-38 218H38V244Q38 250 15 256Q15 275 44 289Q0 301 -44 289Q-15 275 -15 256Q-38 250 -38 244Z"
      fill="${side}" stroke="currentColor" stroke-width="1.7"/>
    <path d="M-27 220H27V243Q27 248 9 256Q9 277 27 291Q0 297 -27 291Q-9 277 -9 256Q-27 248 -27 243Z"
      fill="${well}" stroke="${ink}" stroke-width="1.2"/>
    <path d="M-26 221H26V243Q26 248 8 256Q8 277 26 291L11 299L7 291L0 ${exhaust}L-8 291L-12 299L-26 291Q-8 277 -8 256Q-26 248 -26 243Z"
      fill="${hot}"/>
    <path d="M-20 223H20L9 240L9 236L0 251L-9 236L-9 240Z" fill="${paper}" opacity=".82"/>
    ${injector(218,38)}
    <path d="M-44 289Q0 301 44 289M-15 256Q0 261 15 256" stroke="${soft}" stroke-width="2.5" fill="none"/>
    <path d="M-75 237H-43M32 278H80" stroke="${soft}" stroke-width="1.5"/>
    <text x="125" y="284" font-size="19" fill="${ink}">Nozzle</text>
  </g>`;
}

export const rocketParts = { pump, preburner, turbine, chamber };
