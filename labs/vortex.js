import { iso } from "./iso.js";
import { outletWidth } from "./flow-signals.js";
// Counterflow Ranque–Hilsch tube. The two helices rotate in the same
// sense but advance in opposite axial directions. Their pitch, speed
// and the cone travel illustrate how the streams move.
const warm = "var(--accent)", cool = "var(--blue)", ink = "var(--ink)";
const wall = "var(--trough)", bore = "var(--well)", edge = "var(--edge)", soft = "var(--soft)";
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, tone = ink, size = 19) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${tone}">${label}</text>`;

function flow(d, tone, t, width = 3) {
  return `<g stroke="${tone}" fill="none">
    <path d="${d}" stroke-width="${width}" opacity=".32"/>
    <path d="${d}" stroke-width="${width}" stroke-dasharray="3 16" stroke-dashoffset="${fmt(-57*t)}"/>
  </g>`;
}

// Match the 120–540 K range of the outlet curves. The solid tick is the
// shared inlet temperature. Each bead can move to either side of it.
export function outletThermometer(x,y,inlet,temperature,tone) {
  const position = T => fmt(112*(T-120)/(540-120));
  const start = position(inlet), end = position(temperature);
  return `<g class="outlet-temperature" transform="translate(${x-56} ${y})" pointer-events="none">
    <title>Inlet tick and outlet temperature · 120–540 K</title>
    <path d="M0 0H112" stroke="${wall}" stroke-width="4"/>
    <path d="M${start} 0H${end}" stroke="${tone}" stroke-width="5"/>
    <path d="M${start} -6V6" stroke="${ink}" stroke-width="2"/>
    <circle cx="${end}" cy="0" r="4" fill="${tone}"/>
  </g>`;
}

function arrow(x,y,tone,left = false) {
  return `<path transform="translate(${x} ${y}) scale(${left ? -1 : 1} 1)" d="M-10 -7L0 0L-10 7"
    fill="none" stroke="${tone}" stroke-width="3.5"/>`;
}

// Trace a full helix as two sets of half turns. In projection, the
// near half crosses the core and the far half disappears behind it.
// Work in the projected tube frame. The long axis is +x, tilted 30°
// on the page. A circular yz section projects to a 1:√3 ellipse.
function helix(depth, core, front) {
  const points = [];
  const turns = core ? 5 : 4;
  for (let i = 0; i < turns; ++i) {
    for (let j = 0; j <= 20; ++j) {
      const a = (front ? 0 : Math.PI) + Math.PI * j / 20;
      const r = core ? 8 : 33;
      const distance = i + a / (2*Math.PI);
      const x = (core ? 329 - 48*distance : 129 + 60*distance) - (depth ? r*Math.sin(a)/Math.sqrt(3) : 0);
      const y = 162 - r*Math.cos(a);
      points.push(`${j ? "L" : "M"}${fmt(x)} ${fmt(y)}`);
    }
  }
  return points.join("");
}

const spirals = [false,true].map(depth => ({
  near: helix(depth,false,true), far: helix(depth,false,false),
  inner: helix(depth,true,true), behind: helix(depth,true,false),
}));

function spiral(d, tone, width, t, front) {
  // Use the same travel time for each half turn in projection.
  const turns = tone === warm ? 4 : 5;
  // Interrupt the blue core at each near crossing. On the opposite
  // half of the turn the core is in front of a broken, dimmer line.
  const over = front && tone === warm;
  return `<g class="${front ? "near" : "far"}-turns" stroke="${tone}" fill="none" stroke-width="${width}" opacity="${front ? 1 : .55}">
    ${over ? `<path d="${d}" stroke="${bore}" stroke-width="${width+3}"/>` : ""}
    <path d="${d}" opacity="${front ? .84 : .7}" ${front ? "" : 'stroke-dasharray="5 7"'}/>
    <path d="${d}" pathLength="${turns*100}" stroke-dasharray="19 181" stroke-dashoffset="${fmt(-200*t + (front ? 0 : 100))}"/>
  </g>`;
}

// In the rotated tube frame a circular section has horizontal radius
// r/√3. The cold nozzle faces away, so only its outer silhouette and
// the longitudinal cut are visible. The hot end faces the viewer.
const ellipseRadius = r => fmt(r/Math.sqrt(3));
function casing(depth) {
  const shoulder = fmt(86 - Math.sqrt((54**2 - 21**2)/3));
  const back = depth ? `<g class="far-nozzle" stroke="${soft}" stroke-width="2" fill="${wall}">
    <path d="M86 108A${ellipseRadius(54)} 54 0 0 0 ${shoulder} 141H40V183H${shoulder}A${ellipseRadius(54)} 54 0 0 0 86 216H412V108Z"/>
    <path d="M40 150H98V119H412A${ellipseRadius(43)} 43 0 0 1 412 205H98V174H40Z" fill="${bore}"/>
  </g>` : `<path d="M52 150H98V119H412V205H98V174H52Z" fill="${bore}"/>`;
  const outlet = depth ? 40 : 52;
  return `${back}
  <path d="M86 108H110V119H98V150H${outlet}V141H86Z M145 108H412V119H145Z M${outlet} 174H98V205H412V216H86V183H${outlet}Z"
    fill="${wall}" stroke="${soft}" stroke-width="2.2"/>
  <path d="M110 119V63H145V119" stroke="${soft}" fill="${wall}" stroke-width="2"/>
  <path d="M118 121V63H137V121" fill="${bore}"/>
  ${depth ? `<ellipse cx="127.5" cy="63" rx="17.5" ry="10.1" fill="${soft}"/>
    <ellipse cx="127.5" cy="63" rx="10" ry="5.77" fill="${bore}"/>` : ""}`;
}

// The right arc lies behind the cone and the left one passes in
// front of its tip. Draw those two halves on either side of the valve.
function hotRim(front) {
  const sweep = front ? 0 : 1;
  const arc = r => `M412 ${162-r}a${ellipseRadius(r)} ${r} 0 0 ${sweep} 0 ${2*r}`;
  return `<g class="${front ? 'front' : 'back'}-rim">
    <path d="${arc(54)}V205a${ellipseRadius(43)} 43 0 0 ${1-sweep} 0 -86Z" fill="${edge}"/>
    <path d="${arc(54)}" stroke="${ink}" stroke-width="2" fill="none"/>
    <path ${front ? 'id="tube-bore"' : ""} d="${arc(43)}" stroke="${soft}" stroke-width="2" fill="none"/>
  </g>`;
}

function valve(tip, cone, depth) {
  // Draw the two generators tangent to the projected circular face.
  const radius = 34, rx = depth ? radius/Math.sqrt(3) : 0;
  const x = fmt(cone-rx**2/(cone-tip));
  const span = radius*Math.sqrt(1-(rx/(cone-tip))**2);
  return `<g class="throttle">
    <path d="M${tip} 162L${x} ${fmt(162-span)}V${fmt(162+span)}Z" fill="${wall}" stroke="${ink}" stroke-width="2.2"/>
    ${depth ? `<ellipse cx="${cone}" cy="162" rx="${fmt(rx)}" ry="${radius}" fill="${wall}" stroke="${soft}" stroke-width="2"/>` : ""}
    <path d="M${cone} 157H${cone+48}V167H${cone}Z" fill="${wall}" stroke="${soft}" stroke-width="2"/>
    <path d="M${cone+48} 146v32" stroke="${ink}" stroke-width="6"/>
  </g>`;
}

// The end view makes the inlet's tangential orientation visible.
export function endView(t,depth) {
  return `<g transform="translate(${depth ? "55 193" : "45 53"})">
    <circle r="29" fill="${wall}" stroke="${soft}" stroke-width="2"/>
    <path d="M16 -42V-15A22 22 0 1 0 22 0V-42" fill="${bore}"/>
    <path d="M19 -42V0A19 19 0 1 1 -5 -18" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M-12 -21L-4 -19L-8 -12M13 -22L19 -16L25 -22" stroke="${ink}" stroke-width="2.5" fill="none"/>
    <circle r="8" fill="${cool}" opacity=".75"/>
    <circle transform="rotate(${fmt(360*t)})" cx="19" r="3.5" fill="${warm}"/>
  </g>`;
}

export function vortexStage({ path, t, leg, depth = false }) {
  const { inlet, hot, cold, fraction } = path;
  const active = t === 4 ? 4 : leg;
  const paths = spirals[depth ? 1 : 0];
  const split = Math.round(100*fraction);
  const tip = fmt(383 - 24*fraction);
  const cone = fmt(tip + 55);
  const temp = k => k.toFixed(1)+" K";
  const tone = [ink, warm, warm, cool];
  function region(i, x, y, label, shape, body) {
    const on = i === active;
    return `<g class="plant-unit${on ? " active" : ""}" data-leg="${i}" style="cursor:pointer">
      <title>Inspect ${label.toLowerCase()}</title>
      <path d="${shape}" fill="transparent"/>
      <g font-weight="${on ? 600 : 400}">${text(x,y,label,on ? tone[i] : ink)}</g>
      ${on ? `<path d="M${x-14} ${y+7}h28" stroke="${tone[i]}" stroke-width="3"/>` : ""}
      ${body}
    </g>`;
  }
  const [dx,dy] = iso(-255,0,0);
  const view = depth ? `translate(${255+.87*dx} ${156+.87*dy}) rotate(30) scale(.87) translate(0 -162)` : "scale(1)";
  const handle = `<g class="valve-handle" transform="${view}" style="cursor:ew-resize">
    <title>Drag left for more cold air, right for less</title>
    <path d="M${cone+19} 148h21m-6 -5 6 5-6 5m-9 0-6 -5 6 -5" stroke="${ink}" stroke-width="2" fill="none"/>
    <rect x="363" y="127" width="141" height="70" fill="transparent"/>
  </g>`;
  const readings = (x, y, hotEnd) => text(x,y,hotEnd ? "Hot · "+(100-split)+"%" : "Cold · "+split+"%",hotEnd ? warm : cool,20)+
    text(x,y+28,temp(hotEnd ? hot : cold),ink,23) +
    outletThermometer(x,y+40,inlet,hotEnd ? hot : cold,hotEnd ? warm : cool);
  const labels = depth ? `
    <path d="M228 46L215 34M306 101L293 119M455 180L415 220M152 163L187 125M76 31L106 48" stroke="${soft}" stroke-width="1.7" fill="none"/>
    ${text(52,24,"Far end",soft,18)}${text(455,171,"Near end",soft,18)}
    ${region(0,268,31,"Inlet","M177 0H317V67H170Z",text(268,57,temp(inlet),soft,20))}
    ${region(1,319,86,"Outer swirl","M317 4H390V124L361 203L168 102V67H317Z","")}
    ${region(2,455,144,"Valve","M330 218L390 120V16H510V314H330Z",readings(441,52,true)+handle)}
    ${region(3,157,194,"Cold core","M0 0H170V102L329 200V314H0Z",readings(110,257,false))}` : `
    <path d="M257 76V96M438 76V91L413 122M257 231V222" stroke="${soft}" stroke-width="1.7" fill="none"/>
    ${region(0,128,21,"Inlet","M0 0H181V100H152V144H0Z",text(128,49,temp(inlet),soft,20))}
    ${region(1,257,61,"Outer swirl","M181 0H354V216H152V100H181Z","")}
    ${region(2,438,61,"Valve","M354 0H510V312H354Z",readings(426,263,true)+handle)}
    ${region(3,257,256,"Cold core","M0 144H354V180H152V216H354V312H0Z",readings(83,263,false))}`;
  const weight = outletWidth(1-fraction);
  const bothSides = draw => [-1,1].map(side => `<g transform="translate(0 162) scale(1 ${side})">${draw(side)}</g>`).join("");
  // Stagger the arrows by half a turn to keep them between crossings.
  const hotPath = side => {
    const first = side < 0 ? 220 : 190;
    return flow("M127 36H412",warm,t,weight) + arrow(first,36,warm) + arrow(first+120,36,warm);
  };
  // The two hot paths are split at the annulus. The 285 units before
  // the lip correspond to exactly fifteen periods of the dash pattern.
  return `<g class="plant vortex" data-cycle="vortex" text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Compressed air enters tangentially at ${temp(inlet)}. Outer flow moves right.
      ${100-split}% exits at ${temp(hot)}. The core returns left and ${split}% exits at ${temp(cold)}.</desc>
    ${endView(t,depth)}
    <g transform="${view}">
    ${casing(depth)}
    ${flow("M127.5 63V112Q127.5 126 145 126",ink,t)}
    <path d="M122 87l5.5 6 5.5 -6" stroke="${ink}" stroke-width="3" fill="none"/>
    <g class="outer-vortex">
      ${spiral(paths.far,warm,3,t,false)}
      ${bothSides(hotPath)}
    </g>
    <g class="cold-core">
      ${spiral(paths.behind,cool,2,t,false)}
      ${bothSides(() => `<path d="M345 32Q${tip+6} 4 ${tip-40} 0" fill="none" stroke="${cool}" stroke-width="3" opacity=".75"/>`)}
      <path d="M${tip-35} 162H52" stroke="${cool}" opacity=".18" stroke-width="${fmt(11+12*fraction)}"/>
      ${flow(`M${tip-28} 162H${depth ? 7 : 16}`,cool,t,outletWidth(fraction))}
      ${spiral(paths.inner,cool,2.5,t,true)}
      ${depth ? `<path d="M40 141A${ellipseRadius(21)} 21 0 0 0 40 183Z" fill="${wall}" stroke="${soft}" stroke-width="2"/>` : ""}
      ${arrow(276,162,cool,true)}${arrow(156,162,cool,true)}${arrow(depth ? 4 : 13,162,cool,true)}
    </g>
    ${spiral(paths.near,warm,4,t,true)}
    ${depth ? hotRim(false) : ""}
    ${bothSides(() => flow("M412 36L493 46",warm,t,weight)+arrow(495,46,warm))}
    ${valve(tip,cone,depth)}
    ${depth ? hotRim(true) : ""}
    </g>
    ${labels}
  </g>`;
}
