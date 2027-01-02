import { ink, soft, wall, paper, hot } from "./space.js";

// What a hand holds to an engine: a blowtorch to its hot wall, and dry ice to its cold
// one. They are drawn on the page over the engine, where (x, y) is the spot they touch.
// `level` goes from 0 to 1 as they come and go, and `time` in seconds moves them.
const f = n => Number(n.toFixed(1));
const noise = (i,k) => { const v = Math.sin(i*91.7+k*47.3)*24634.6345; return v-Math.floor(v); };
const wave = (time, i) => Math.sin(time*(23+7*i)+i*2.1)*.5+Math.sin(time*(41+5*i)+i)*.5;

const gradients = `<defs>
  <radialGradient id="tool-glow"><stop offset="0" stop-color="#fff1c9" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb04d" stop-opacity=".75"/><stop offset="1" stop-color="#ff5a1f" stop-opacity="0"/></radialGradient>
  <radialGradient id="tool-fog"><stop offset="0" stop-color="var(--fog)" stop-opacity=".75"/><stop offset=".55" stop-color="var(--fog)" stop-opacity=".32"/><stop offset="1" stop-color="var(--fog)" stop-opacity="0"/></radialGradient>
  <linearGradient id="tool-flame" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#4f8dff" stop-opacity=".95"/><stop offset=".4" stop-color="#7cc4ff" stop-opacity=".85"/><stop offset=".72" stop-color="#ffb04d" stop-opacity=".8"/><stop offset="1" stop-color="#ff6a2b" stop-opacity="0"/></linearGradient>
</defs>`;

// The torch comes in from the lower right, `tilt` degrees below level. Along its own line the nozzle is at 46 and
// the flame reaches back to the wall at 0.
// `lit` is how hard it burns. In the hand it has only a pilot light until it is used.
function torch(x, y, tilt, level, time, lit=level) {
  const away = (1-level)*70, roar = lit*(1+.09*wave(time,1)), long = 50*roar, high = 11*roar*(1+.12*wave(time,2));
  const tongue = (l, h, sway) => `M46 ${f(-h*.45)}C${f(46-l*.35)} ${f(-h)} ${f(46-l*.7)} ${f(-h*.7+sway)} ${f(46-l)} ${f(sway)}C${f(46-l*.7)} ${f(h*.7+sway)} ${f(46-l*.35)} ${f(h)} 46 ${f(h*.45)}Z`;
  const sparks = Array.from({length:7},(_,i) => {
    const age = (time*(1.6+noise(i,1))+noise(i,2))%1, angle = Math.PI*(.62+.9*noise(i,3)), far = 10+46*age;
    return `<circle cx="${f(far*Math.cos(angle))}" cy="${f(far*Math.sin(angle)*.8)}" r="${f(1.9*(1-age)+.3)}" fill="#ffc069" opacity="${f(lit*(1-age))}"/>`;
  }).join("");
  return `<g class="blowtorch" transform="translate(${f(x)} ${f(y)}) rotate(${tilt})">
    <circle r="${f(25*roar)}" fill="url(#tool-glow)" opacity="${f(.85*lit)}"/>
    <path d="${tongue(long+6,high*1.35,2*wave(time,3))}" fill="url(#tool-flame)" opacity=".7"/><path d="${tongue(long*.62,high*.62,wave(time,4))}" fill="#dff1ff" opacity="${f(.9*lit)}"/>${sparks}
    <g transform="translate(${f(away)} 0)" opacity="${f(level)}" stroke="${ink}" stroke-width="2" stroke-linejoin="round">
      <path d="M46 -7L56 -5V5L46 7Z" fill="${soft}"/><path d="M56 -4H84V4H56Z" fill="${wall}"/>
      <path d="M82 -8H96V8H82Z" fill="${soft}"/><rect x="96" y="-14" width="58" height="28" rx="9" fill="${hot}"/><path d="M110 -14V14M140 -14V14" fill="none" stroke-width="1.5"/>
      <path d="M86 8L80 22H89L94 8Z" fill="${wall}"/></g></g>`;
}

// Carbon dioxide goes from solid to gas and chills the damp air to fog. Cold fog is
// heavy, so it rolls off the block and sinks.
function dryIce(x, y, level, time, fog=level) {
  const puffs = (from, count, wide, up) => Array.from({length:count},(_,k) => {
    const i = from+k, age = (time*(.3+.2*noise(i,1))+noise(i,2))%1, side = noise(i,3)<.5 ? -1 : 1, reach = wide*(.25+.75*noise(i,4));
    const px = side*(13*noise(i,5)+reach*age**.7)+4*Math.sin(time*1.7+i), py = -14*noise(i,6)-up*Math.sin(Math.PI*Math.min(1,age*1.6))*(.4+noise(i,7))+84*age**2*(.5+.7*noise(i,8));
    return `<circle cx="${f(px)}" cy="${f(py)}" r="${f(11+33*age)}" fill="url(#tool-fog)" opacity="${(fog*Math.min(1,age*7)*(1-age)**1.1).toFixed(2)}"/>`;
  }).join("");
  const drop = (1-level)*-34;
  return `<g class="dry-ice" transform="translate(${f(x)} ${f(y)})">${puffs(0,20,90,12)}
    <g transform="translate(0 ${f(drop)})" opacity="${f(Math.min(1,level*1.4))}" stroke="${ink}" stroke-width="1.6" stroke-linejoin="round">
      <path d="M-17 -15L3 -21L19 -14L-1 -7Z" fill="#f6fbff"/><path d="M-17 -15L-1 -7V5L-17 -3Z" fill="#cfe3f0"/><path d="M19 -14L-1 -7V5L19 -2Z" fill="#b3d0e3"/>
      <path d="M-9 -15L0 -11M3 -17L9 -13M-12 -8L-7 -5M6 -5L13 -8" fill="none" stroke="#ffffff" stroke-width="1.2"/></g>${puffs(40,26,112,20)}</g>`;
}

// How near a wall is to breaking, `share` from 0 to 1: it glows, or frost grows on it.
function glow(x, y, share, time) {
  return `<circle class="wall-glow" cx="${f(x)}" cy="${f(y)}" r="${f(22+30*share+2*share*wave(time,5))}" fill="url(#tool-glow)" opacity="${(.75*share).toFixed(2)}"/>`;
}
function frost(x, y, share) {
  const stars = Array.from({length:Math.round(16*share)},(_,i) => {
    const angle = 2*Math.PI*noise(i,11), far = 34*Math.sqrt(noise(i,12)), size = 2.5+3.5*noise(i,13), u = x+1.3*far*Math.cos(angle), v = y+.7*far*Math.sin(angle);
    return [0,1,2].map(k => { const a = k*Math.PI/3+noise(i,14); return `M${f(u-size*Math.cos(a))} ${f(v-size*Math.sin(a))}L${f(u+size*Math.cos(a))} ${f(v+size*Math.sin(a))}`; }).join("");
  }).join("");
  return `<g class="wall-frost" fill="none" stroke-linecap="round"><path d="${stars}" stroke="${paper}" stroke-width="3" opacity=".5"/><path d="${stars}" stroke="var(--fog)" stroke-width="1.3"/></g>`;
}

export function handTools({ torch:hotSpot, ice, tilt=38 }, at, { heat=0, chill=0, hotShare=0, coldShare=0, time=0 }) {
  if (!(heat || chill || hotShare || coldShare)) return "";
  const [x,y] = at(hotSpot), [u,v] = at(ice);
  return `<g class="hand-tools" pointer-events="none">${gradients}${hotShare ? glow(x,y,hotShare,time) : ""}${coldShare ? frost(u,v,coldShare) : ""}
    ${heat ? torch(x,y,tilt,heat,time) : ""}${chill ? dryIce(u,v,chill,time) : ""}</g>`;
}

/** One of them carried by the pointer to (x, y), smaller than beside an engine. On the right half
 *  of a picture the torch points the other way, so that it does not leave it. */
export function carried({ kind, x, y, on }, time, middle=255) {
  const turn = kind==="torch" && x>middle ? -1 : 1, size = .72;
  return `<g class="hand-tools" pointer-events="none">${gradients}<g transform="translate(${f(x)} ${f(y)}) scale(${turn*size} ${size})">${kind==="torch" ? torch(0,0,38,1,time,on ? 1.15 : .22) : dryIce(0,8,1,time,on ? 1 : .3)}</g></g>`;
}
