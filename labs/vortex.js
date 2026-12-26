// Counterflow Ranque–Hilsch tube. The two helices rotate in the same
// sense but advance in opposite axial directions. Their pitch, speed
// and the cone travel illustrate how the streams move.
const warm = "var(--accent)", cool = "var(--blue)", ink = "var(--ink)";
const wall = "var(--trough)", bore = "var(--well)", edge = "var(--edge)", soft = "var(--soft)";
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, tone = ink, size = 19) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${tone}">${label}</text>`;

function flow(d, tone, t, weight = 3) {
  return `<g stroke="${tone}" fill="none">
    <path d="${d}" stroke-width="${weight}" opacity=".32"/>
    <path d="${d}" stroke-width="${weight}" stroke-dasharray="3 16" stroke-dashoffset="${fmt(-57*t)}"/>
  </g>`;
}

function arrow(x,y,tone,left = false) {
  return `<path transform="translate(${x} ${y}) scale(${left ? -1 : 1} 1)" d="M-10 -7L0 0L-10 7"
    fill="none" stroke="${tone}" stroke-width="3.5"/>`;
}

// Trace a full helix as two sets of half turns. In projection, the
// near half crosses the core and the far half disappears behind it.
function helix(depth, core, front) {
  const points = [];
  const turns = core ? 5 : 4;
  for (let i = 0; i < turns; ++i) {
    for (let j = 0; j <= 20; ++j) {
      const a = (front ? 0 : Math.PI) + Math.PI * j / 20;
      const z = depth ? Math.sin(a) : 0;
      const distance = i + a / (2*Math.PI);
      const x = core ? 329 - 48 * distance - 3*z : 129 + 60 * distance - 14*z;
      const y = 162 - (core ? 8 : 33) * Math.cos(a) + (core ? 1 : 5)*z;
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
  return `<g stroke="${tone}" fill="none" stroke-width="${width}">
    <path d="${d}" opacity="${front ? .68 : .25}"/>
    <path d="${d}" pathLength="${turns*100}" stroke-dasharray="19 181" stroke-dashoffset="${fmt(-200*t + (front ? 0 : 100))}"/>
  </g>`;
}

function casing(depth) {
  return `${depth ? `
  <path d="M86 108l13 -7h313q17 0 17 51t-17 57l-10 7H86Z" fill="${wall}" stroke="${soft}" stroke-width="2"/>
  <ellipse cx="412" cy="162" rx="17" ry="54" fill="${wall}" stroke="${soft}" stroke-width="2"/>
  <ellipse id="tube-bore" cx="412" cy="162" rx="13" ry="43" fill="${bore}" stroke="${edge}"/>
  <path d="M52 141l13 -6H91V176L52 183Z" fill="${wall}" stroke="${soft}" stroke-width="2"/>` : ""}
  <path d="M52 150H98V119H412V205H98V174H52Z" fill="${bore}"/>
  <path d="M86 108H110V119H98V150H52V141H86Z M145 108H412V119H145Z M52 174H98V205H412V216H86V183H52Z"
    fill="${wall}" stroke="${soft}" stroke-width="2.2"/>
  <path d="M110 119V63H145V119" stroke="${soft}" fill="${wall}" stroke-width="2"/>
  <path d="M118 121V63H137V121" fill="${bore}"/>
  ${depth ? `<ellipse cx="127.5" cy="63" rx="17.5" ry="5.5" fill="${soft}"/>
    <ellipse cx="127.5" cy="63" rx="10" ry="3" fill="${bore}"/>
    <ellipse cx="86" cy="162" rx="13" ry="54" fill="none" stroke="${edge}" stroke-width="2"/>
    <ellipse cx="52" cy="162" rx="7" ry="21" fill="${wall}" stroke="${soft}" stroke-width="2"/>
    <ellipse cx="52" cy="162" rx="4" ry="12" fill="${bore}"/>
    <path d="M95 108H110M145 108H412M98 205H409" stroke="${ink}" stroke-width="1.5"/>` : ""}`;
}

// The end view makes the inlet's tangential orientation visible.
function endView(t) {
  return `<g transform="translate(45 53)">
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
  return `<g class="plant vortex" data-cycle="vortex" text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Compressed air enters tangentially at ${temp(inlet)}. Outer flow moves right.
      ${100-split}% exits at ${temp(hot)}. The core returns left and ${split}% exits at ${temp(cold)}.</desc>
    ${casing(depth)}
    ${endView(t)}
    ${flow("M127.5 63V112Q127.5 126 145 126",ink,t)}
    <path d="M122 87l5.5 6 5.5 -6" stroke="${ink}" stroke-width="3" fill="none"/>
    <g class="outer-vortex">
      ${spiral(paths.far,warm,3,t,false)}
      ${[-1,1].map(side => `<g transform="translate(0 162) scale(1 ${side})">
        ${flow("M127 36H361Q391 36 419 37L493 46",warm,t,fmt(3+3*(1-fraction)))}
        ${arrow(220,36,warm)}${arrow(340,36,warm)}${arrow(495,46,warm)}
      </g>`).join("")}
    </g>
    <g class="cold-core">
      ${spiral(paths.behind,cool,2,t,false)}
      ${[-1,1].map(side => `<path transform="translate(0 162) scale(1 ${side})"
        d="M345 32Q${tip+6} 4 ${tip-40} 0" fill="none" stroke="${cool}" stroke-width="3" opacity=".75"/>`).join("")}
      <path d="M${tip-35} 162H52" stroke="${cool}" opacity=".18" stroke-width="${fmt(11+12*fraction)}"/>
      ${flow(`M${tip-28} 162H16`,cool,t,fmt(3+3*fraction))}
      ${spiral(paths.inner,cool,2.5,t,true)}
      ${arrow(252,162,cool,true)}${arrow(156,162,cool,true)}${arrow(13,162,cool,true)}
    </g>
    ${spiral(paths.near,warm,4,t,true)}
    <g class="throttle">
      <path d="M${cone} 157H${cone+48}V167H${cone}Z" fill="${wall}" stroke="${soft}" stroke-width="2"/>
      <path d="M${tip} 162L${cone} 128V196Z" fill="${wall}" stroke="${ink}" stroke-width="2.2"/>
      ${depth ? `<ellipse cx="${cone}" cy="162" rx="7" ry="34" fill="${wall}" stroke="${soft}" stroke-width="2"/>` : ""}
      <path d="M${cone+48} 146v32" stroke="${ink}" stroke-width="6"/>
    </g>
    <path d="M257 76V96M438 76V91L413 122M257 231V222" stroke="${soft}" stroke-width="1.7" fill="none"/>
    ${region(0,128,21,"Inlet","M0 0H181V100H152V144H0Z",text(128,49,temp(inlet),soft,20))}
    ${region(1,257,61,"Outer swirl","M181 0H354V216H152V100H181Z","")}
    ${region(2,438,61,"Valve","M354 0H510V312H354Z",
      text(426,263,"Hot · "+(100-split)+"%",warm,20)+text(426,292,temp(hot),ink,23)+
      `<g class="valve-handle" style="cursor:ew-resize">
        <title>Drag left for more cold air, right for less</title>
        <path d="M${cone+13} 148h24m-6 -5 6 5-6 5m-12 0-6 -5 6 -5" stroke="${soft}" stroke-width="2" fill="none"/>
        <rect x="356" y="127" width="148" height="70" fill="transparent"/>
      </g>`)}
    ${region(3,257,256,"Cold core","M0 144H354V180H152V216H354V312H0Z",
      text(83,263,"Cold · "+split+"%",cool,20)+text(83,292,temp(cold),ink,23))}
  </g>`;
}
