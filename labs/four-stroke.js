const ink = "var(--ink)", soft = "var(--soft)", hot = "var(--accent)", idle = "var(--trough)";
const fmt = x => Number(x.toFixed(2));

// The head clearance is only a few pixels on a phone. Show an enlarged
// section of the active component, driven by the same angular events.
export function detail(s,path) {
  // The disc expands with the released fraction. Its intensity identifies
  // the selected fuel energy independently of ignition timing.
  const progress = path.heat ? s.Q/path.heat : 0;
  const fuel = path.heat/900;
  const tone = s.burning ? hot : soft;
  const spray = [-1,-.5,0,.5,1].map(k => {
    const y = 20-5*Math.abs(k);
    return `<path d="M0 1L${k*21} ${y}" stroke="${s.burning?ink:hot}" stroke-width="${fmt(1.5+2*fuel)}" stroke-dasharray="2 4" stroke-dashoffset="${fmt(-s.deg)}"/>`;
  }).join("");
  const tip = path.diesel ? `<path d="M-5 -25V-16H-10V-8L-4 0H4L10 -8V-16H5V-25" fill="${idle}" stroke="${ink}" stroke-width="2"/>
    <path d="M0 -25V-5" stroke="${s.injecting?hot:soft}" stroke-width="4"/>
    ${s.injecting ? spray : ""}` :
    `<path d="M-7 -25V-4H7V-25" stroke="${ink}" stroke-width="2" fill="${idle}"/>
    <path d="M-12 -17H12M-12 -11H12M0 -4V2M10 -6V11H-2" fill="none" stroke="${ink}" stroke-width="3"/>
    ${s.spark ? `<path d="M0 1L-4 6H3L0 11" stroke="${hot}" stroke-width="3.5" fill="none"/>` : ""}`;
  return `<g class="head-detail" transform="translate(-177 135)">
    <circle r="31" fill="var(--well)" stroke="${tone}" stroke-width="1.8"/>
    ${s.burning ? `<circle class="burn" cy="6" r="${fmt(6+18*progress)}" fill="${hot}" fill-opacity="${fmt(.15+.56*fuel)}" stroke="${hot}"/>` : ""}
    ${tip}
  </g>`;
}
