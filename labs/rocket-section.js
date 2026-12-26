import { isoPath, isoPlane, isoPoint, isoRing } from "./iso.js";

// The two vertical turbopump assemblies sit on opposite sides of the
// x = y plane. Their discs turn in xy, with both shafts parallel to z.
const ink = "var(--ink)", edge = "var(--edge)", paper = "var(--paper)";
const soft = "var(--soft)", hot = "var(--accent)", well = "var(--well)";
const side = "var(--trough)";
const round = n => Number(n.toFixed(2));

// At each height the transverse radius lies along (1,−1,0). Joining
// the projected front semicircles gives a revolved shell in section.
const point = (h,r) => [r/Math.SQRT2,-r/Math.SQRT2,-h];
function front(h,r) {
  return Array.from({length:17},(_,i) => {
    const a = Math.PI*(i/16-.25);
    return [r*Math.cos(a),r*Math.sin(a),-h];
  });
}
function casing(profile) {
  const sides = profile.map(([h,r]) => point(h,r));
  const back = profile.map(([h,r]) => point(h,-r)).reverse();
  const outline = sides.concat(front(...profile.at(-1)),back,front(...profile[0]).reverse());
  return `<path d="${isoPath(outline,true)}" fill="${side}" stroke="currentColor" stroke-width="1.8"/>
    <path d="${isoRing("xy",0,0,-profile[0][0],profile[0][1])}" fill="${edge}" stroke="currentColor" stroke-width="1.6"/>`;
}

function pump(t, colour) {
  const vanes = Array.from({length:6},(_,i) =>
    `<path transform="rotate(${i*60})" d="M-3 3Q-5 10 9 13Q3 8 3 2Z"/>`).join("");
  return `<g class="pump plant-rotor">
    ${casing([[24,20],[42,20]])}
    <g transform="${isoPlane("xy",0,0,-24)}">
      <circle r="16" fill="${well}"/>
      <g transform="rotate(${round(t*360)})" fill="${colour}">${vanes}</g>
      <circle r="3.5" fill="${ink}"/>
    </g>
  </g>`;
}

function preburner(t,colour,size) {
  return `<g class="preburner">
    ${casing([[105,22],[119,22],[134,9]])}
    <path d="${isoPath([point(108,-15),point(131,-7),point(131,7),point(108,15)],true)}"
      fill="${well}" stroke="${soft}" stroke-width="1.5"/>
    <path class="plant-flame" d="${isoPath([point(109,-11),point(121,-6),point(118,-5),point(129+2*Math.sin(12*Math.PI*t),0),
      point(118,5),point(121,6),point(109,11)],true)}" fill="${colour}"
      transform="translate(0 109) scale(${round(size)}) translate(0 -109)"/>
  </g>`;
}

function turbine(t) {
  const blades = Array.from({length:6},(_,i) =>
    `<path transform="rotate(${i*60})" d="M-2 0L-5 15L3 16L2 0Z"/>`).join("");
  return `<g class="turbine">
    ${casing([[153,13],[181,20]])}
    <g class="plant-rotor" transform="${isoPlane("xy",0,0,-173)}">
      <circle r="17" fill="${well}" stroke="${soft}"/>
      <g transform="rotate(${round(t*360)})" fill="${soft}">${blades}</g>
    </g>
    <path d="${isoPath([[0,0,-153],[0,0,-173]])}" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function chamber(t,{main,plume}) {
  const exhaust = round(285+plume*(23+2*Math.sin(t*10*Math.PI)));
  const side = round(285+15*plume), notch = round(285+7*plume);
  return `<g class="main-chamber">
    ${casing([[221,28],[245,28],[259,12],[269,16],[281,30]])}
    <path class="rocket-plume" d="M-24 221H24V243L8 258Q8 273 26 283L8 ${side}L6 ${notch}L0 ${exhaust}L-6 ${notch}L-8 ${side}L-26 283Q-8 273 -8 258L-24 243Z"
      fill="${hot}" stroke="${ink}" stroke-width="1.4"/>
    <path class="plant-flame" d="M-19 223H19L10 239L10 235L0 252L-10 235L-10 239Z" fill="${paper}"
      transform="translate(0 223) scale(${round(main)}) translate(0 -223)"/>
    <path d="${isoPath(front(281,30))}" stroke="${soft}" stroke-width="2.5" fill="none"/>
    <path d="M-75 237H-42M32 278H80" stroke="${soft}" stroke-width="1.5"/>
    <text x="125" y="284" font-size="19" fill="${ink}">Nozzle</text>
  </g>`;
}

export function rocketSection({full,left,right,t,frac,pipe,row,text,fuel,oxidiser,preburn,signals}) {
  const tower = (sign,body) => `<g transform="translate(255 0) translate(${isoPoint(sign*84,-sign*84,0)})">${body}</g>`;
  // Reflect the right half through x=y for the fuel tower.
  const branch = (sign,points) => isoPath(points.map(([x,y,h]) => sign === 1 ? [x,y,-h] : [y,x,-h]));
  const stream = sign => sign < 0 ? signals.fuel : signals.oxygen;
  const takeoff = sign => full ? (sign < 0 ? 67 : 89) : 77;
  function feed(sign,colour,burns) {
    const x = sign*145.5;
    const {inlet,cross,local,outlet} = stream(sign);
    const start = cross ? takeoff(sign) : 42;
    const pipeDown = (a,b,width,...arrow) => pipe(branch(sign,[[84,-84,a],[84,-84,b]]),colour,width,...arrow);
    const path = branch(sign,[[84,-84,burns ? 181 : start],[84,-84,194],[84,-64,194],[19,1,194],[19,1,211]]);
    return (cross ? pipeDown(42,start,inlet) : "") +
      pipe(path,colour,outlet,sign*79,204,sign===1?180:0)+
      (burns ? pipeDown(start,105,local,x,97,90) + pipeDown(134,153,outlet,x,143,90)
        : `<g class="bypass">${text(x+sign*54,121,(100-frac)+"%",colour,18)}${text(x+sign*54,143,"Bypass",soft,18)}</g>`);
  }
  function cross(sign,colour) {
    const h = takeoff(sign);
    const d = branch(sign,[[84,-84,h],[65,-84,h],[-73,54,h],[-73,73,h],[-73,73,105]]);
    return `<g class="crossfeed">
      ${pipe(d,colour,stream(sign).cross,-sign*59,h-9.5,sign===1?180:0)}
      <rect x="-25" y="${h-20}" width="50" height="21" fill="${paper}"/>
      ${text(0,h-4,frac+"%",colour,18)}
    </g>`;
  }
  function drive(sign) {
    const d = branch(sign,[[84,-84,166],[156,-84,166],[156,-84,32],[84,-84,32]]);
    return `<g class="drive">
      <path d="${d}" stroke="${soft}" stroke-dasharray="7 4" stroke-width="2.8" fill="none"/>
      <path d="M${sign*208-5} 94l5 -7 5 7" fill="none" stroke="${soft}" stroke-width="2.5"/>
      <rect x="${sign*208-30}" y="109" width="60" height="25" fill="${paper}"/>
      ${text(sign*208,127,"Shaft",soft,18)}
    </g>`;
  }
  return `<g transform="translate(255 0)">
    ${left ? drive(-1) : ""}${right ? drive(1) : ""}
    ${full ? "" : `<path d="${isoPath([[-84,84,-33],[84,-84,-33]])}" stroke="${soft}" stroke-width="3" stroke-dasharray="8 4"/>`}
    ${feed(-1,fuel,left)}${feed(1,oxidiser,right)}
    ${left ? cross(1,oxidiser) : ""}
    ${full ? `<path d="M126.44 73V86" stroke="${paper}" stroke-width="12"/>` : ""}
    ${right ? cross(-1,fuel) : ""}
  </g>
    ${row(0,255,full?30:17,`
      ${text(51,22,"Fuel",fuel)}${text(465,22,"Oxygen",oxidiser)}
      ${pipe("M110 5V19",fuel,signals.fuel.inlet,110,10,90)}${pipe("M400 5V19",oxidiser,signals.oxygen.inlet,400,10,90)}
      ${tower(-1,pump(t,fuel))}${tower(1,pump(t,oxidiser))}`)}
    ${row(1,255,122,`${left?tower(-1,preburner(t,preburn,signals.fuel.flame)):""}${right?tower(1,preburner(t,oxidiser,signals.oxygen.flame)):""}`)}
    ${row(2,255,175,`${left?tower(-1,turbine(t)):""}${right?tower(1,turbine(t)):""}`)}
    ${row(3,108,243,tower(0,chamber(t,signals)))}`;
}
