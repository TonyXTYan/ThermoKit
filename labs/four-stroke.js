import { sliderCrank, runningGear, cylinder, sectionPlane } from "./slider-crank.js";
import { heatInput } from "./piston-response.js";

const ink = "var(--ink)", soft = "var(--soft)", hot = "var(--accent)", cold = "var(--blue)";
const idle = "var(--trough)", paper = "var(--paper)";
const fmt = x => Number(x.toFixed(2));
const text = (x,y,label,colour=soft,size=18) =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;

// A section through a pair of poppet valves. Each disc opens downwards
// into the cylinder. Its motion peaks halfway through the open stroke.
function valve(s, intake) {
  const lift = 9*(intake ? s.inletLift : s.exhaustLift);
  const colour = lift ? (intake ? cold : hot) : soft;
  const port = `M${intake?44:66} -12H28Q18 -12 18 -3V0`;
  const offset = fmt((intake ? -1 : 1)*s.deg*.55);
  return `<g class="${intake ? "inlet" : "exhaust"}-valve" transform="scale(${intake?-1:1} 1)">
    <path d="${port}" stroke="${colour}" stroke-width="16" fill="none"/>
    <path d="${port}" stroke="${paper}" stroke-width="12" fill="none"/>
    ${lift ? `<path d="${port}" stroke="${colour}" stroke-dasharray="1 8" stroke-dashoffset="${offset}" stroke-linecap="round" fill="none" stroke-width="3"/>
      <path d="${intake?"M42 -16L36 -12L42 -8":"M50 -16L56 -12L50 -8"}" stroke="${colour}" fill="none" stroke-width="2.5"/>` : ""}
    <g class="poppet" transform="translate(18 ${fmt(lift)})" stroke="${ink}">
      <path d="M0 -2V-26M-4 -26H4" fill="none" stroke-width="2.5"/>
      <path d="M-2 -5L-9 0V1H9V0L2 -5Z" fill="${colour}" stroke-width="1.2"/>
    </g>
  </g>`;
}

function ignition(s,diesel,room) {
  const active = diesel ? s.injecting : s.spark;
  const colour = active ? hot : ink;
  const head = diesel
    ? `<path d="M-5 -23H5V-8L2 0H-2L-5 -8Z" fill="${idle}" stroke="${colour}" stroke-width="2"/>
       <path d="M0 -31V-5" stroke="${colour}" stroke-width="3"/>`
    : `<path d="M-4 -20H4V-2H-4Z" fill="${idle}" stroke="${colour}" stroke-width="2"/>
       <path d="M0 -29V-20M-6 -15H6M-6 -10H6M0 -2V1" stroke="${colour}" stroke-width="2.6"/>`;
  const spray = diesel ? `<path d="M0 0L-15 8M0 0V9M0 0L15 8" stroke-dasharray="2 2"/>`
    : `<path d="M1 0L-6 5H3L-1 9L8 4H0Z" fill="${hot}"/>`;
  return `<g class="${diesel ? "injector" : "spark-plug"}">${head}
    ${active ? `<g class="ignition" transform="scale(1 ${fmt(Math.min(1,room/11))})" fill="none" stroke="${ink}" stroke-width="1.6">${spray}</g>` : ""}
  </g>`;
}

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

export function fourStrokeStage({path,gas:s,depth,light,leg,report}) {
  // sliderCrank measures from bottom dead centre, our first stroke starts at the top.
  const mechanism = sliderCrank(s.angle+Math.PI,path.compression);
  const {roof,crown} = mechanism;
  const {rear,linkage,front} = runningGear(mechanism,fmt(s.deg+180),depth);
  report?.({ gas:[255,(roof+crown)/2], source:[255,roof], sink:[255+55,roof-12], work:[255,230] });
  const degree = Math.round(s.deg)+"°";
  const inlet = s.inletLift>0, outlet = s.exhaustLift>0;
  const inletStatus = s.deg===0 ? "Opening" : inlet ? "Open" : "Shut";
  const outletStatus = s.deg===540 ? "Opening" : outlet ? "Open" : "Shut";
  const fresh = path.diesel || !path.heat ? "Air" : "Air + fuel";
  const fuel = path.diesel ? "Diesel" : "Petrol";
  const control = path.diesel ? "Injector" : "Spark plug";
  const live = s.spark || s.injecting;
  const event = !path.heat ? "Fuel off" : s.spark ? "Spark" : s.injecting ? "Spray" : path.trigger+"°";
  const portY = k => fmt(roof-12+(depth ? k : 0));
  return `<g class="four-stroke" transform="translate(255 0)" text-anchor="middle">
    <desc id="heat-description">${fuel} engine at ${degree}. ${s.phase}. Inlet ${inletStatus.toLowerCase()}, exhaust ${outletStatus.toLowerCase()}. ${control} ${event}.</desc>
    ${rear}
    ${cylinder(mechanism,s.T,null,s.burning?hot:soft,depth,light)}
    <g class="valve-head" transform="${sectionPlane(depth)}"><g transform="translate(0 ${fmt(roof)})">
      ${valve(s,true)}${valve(s,false)}
      ${ignition(s,path.diesel,crown-roof)}
    </g></g>
    ${linkage}${front}
    <g class="note" stroke="var(--edge)" stroke-width="1.5" fill="none">
      <path d="M-124 40H-97L-69 ${portY(-22)}H${depth?-43:-49}M112 40H97L80 ${portY(33)}H${depth?62:71}"/>
      <path d="M-115 243H-82L-54 241M115 226H104L${depth?"93 205":"63 215"}"/>
    </g>
    ${text(-177,34,"Inlet valve",inlet?cold:soft)}
    ${text(-177,60,inlet?fresh:inletStatus,inlet?cold:ink,21)}
    ${text(177,34,"Exhaust valve",outlet?hot:soft)}
    ${text(177,60,outletStatus,outlet?hot:ink,21)}
    ${text(-177,95,control,live?hot:soft)}
    ${detail(s,path)}
    ${text(-177,192,event,live?hot:ink,21)}
    ${text(177,122,s.burning?"Burning":"Cylinder",s.burning?hot:soft)}
    ${text(177,150,Math.round(s.T)+" K",s.burning?hot:ink,22)}
    ${heatInput(177,178,path,s,leg)}
    ${text(-177,235,"Crank")}${text(-177,261,degree,ink,22)}
    ${text(177,218,"Flywheel")}${text(177,246,s.deg<360?"Turn 1":"Turn 2",ink,21)}
  </g>`;
}
