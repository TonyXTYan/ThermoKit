import { camPosition } from "../js/stirling.js";
import { wheelRim } from "./rim.js";

const ink = "var(--ink)", soft = "var(--soft)", edge = "var(--edge)", dark = "var(--trough)";
const fmt = x => Number(x.toFixed(3));
const centre = 236, maxRadius = 53, lift = 36;
const grooves = new WeakMap();

// Both wheels turn clockwise in phase. At shaft angle θ the point on
// the wheel that meets the vertical follower was at −θ from the top.
// Its radius is the centre height minus the follower's screen height.
function groove(path, right) {
  if (!grooves.has(path)) grooves.set(path, []);
  const tracks = grooves.get(path);
  const index = +right;
  if (tracks[index]) return tracks[index];
  const min = 1 / path.ratio;
  const levels = right ? [0,0,1,min,0] : [min,1,0,0,min];
  const points = Array.from({ length: 240 }, (_,i) => {
    const a = i * Math.PI / 120, j = Math.floor(i/60), f = camPosition(i/60)-j;
    const r = maxRadius - lift * ((1-f)*levels[j] + f*levels[j+1]);
    return fmt(-r*Math.sin(a)) + " " + fmt(-r*Math.cos(a));
  });
  return tracks[index] = "M"+points.join("L")+"Z";
}

function wheel(x, right, height, {gas, path, depth}) {
  const angle = fmt(gas.angle*180/Math.PI);
  const tone = right ? "var(--blue)" : "var(--accent)";
  const track = groove(path,right);
  const roller = fmt(height - maxRadius);
  const wrist = fmt(95 + height + 10 - centre);
  return `<g class="cam-assembly" transform="translate(${x} ${centre})">
    ${wheelRim(68, depth)}
    <circle r="68" stroke="${ink}" stroke-width="2" fill="var(--paper)"/>
    <circle r="59" fill="var(--well)" stroke="${edge}" stroke-width="2"/>
    <g class="flywheel" transform="rotate(${angle})">
      ${Array.from({length:6},(_,i)=>`<g transform="rotate(${60*i})">
        <path d="M0 8V59" stroke="${edge}" stroke-width="3"/>
      </g>`).join("")}
      <path d="${track}" stroke="${tone}" stroke-width="7" fill="none"/>
      <path class="cam-groove" d="${track}" stroke="var(--paper)" stroke-width="3" fill="none"/>
      <path d="M-8 -63H8" stroke="${tone}" stroke-width="7"/>
      <circle r="10" fill="${soft}" stroke="${ink}" stroke-width="2"/>
      <circle r="4" fill="var(--paper)"/>
    </g>
    <rect x="-6" y="${wrist}" width="12" height="${fmt(roller-wrist)}" fill="${soft}" stroke="var(--paper)" stroke-width="2"/>
    <circle class="follower" cy="${roller}" r="7" stroke="${ink}" stroke-width="2" fill="${dark}"/>
    <circle cy="${roller}" r="3.5" fill="${tone}"/>
    <rect x="-12" y="-80" width="24" height="9" rx="2" fill="${edge}" stroke="${ink}"/>
  </g>`;
}

export function camDrive(frame, left, right) {
  const {gas} = frame;
  const belt = 'M90 211H420A25 25 0 0 1 420 261H90A25 25 0 0 1 90 211Z';
  return `<g class="cam-drive">
    <path d="${belt}" fill="none" stroke="${edge}" stroke-width="4"/>
    <path d="M90 211H420M420 261H90" fill="none" stroke="${ink}" stroke-width="2" stroke-dasharray="3 10.09" stroke-dashoffset="${fmt(-25*gas.angle)}"/>
    ${wheel(90,false,left,frame)}${wheel(420,true,right,frame)}
  </g>`;
}
