import { randomFrom } from "./kit/run.js";
import { scene, projectionCamera, isoPitch, ink, soft, paper, hot, cold, label, stroke, round } from "./space.js";
import { pair, small, signedEntropy } from "./contact-values.js";
import { thermalRGB } from "./colour.js";

// The two cells are shown side by side, each about its own centre. The link
// between them carries heat only. In 2D every trajectory lies in the xz plane.
const front = {yaw:-45, pitch:-isoPitch, perspective:false};
const bridgeY = 140;
const square = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,0,-1]];
const corners = Array.from({length:8}, (_,i) => [i&1 ? 1:-1, i&2 ? 1:-1, i&4 ? 1:-1]);
const tracks = [43, 89].map(seed => {
  const random = randomFrom(seed);
  const normal = () => Math.sqrt(-2*Math.log(1-random())) * Math.cos(2*Math.PI*random());
  return Array.from({length:120}, () => [0,1,2].map(() => [2*random(),normal()]));
});
const bounce = x => 1 - Math.abs(x - 4*Math.floor(x/4) - 2);

function chamber(c, centre, side, colour, planar, perspective) {
  c.fit(planar ? square : corners, 204, 168, centre, bridgeY);
  if (planar) return {
    edge:c.pt(square[side ? 0 : 1])[0],
    svg:c.line(square,soft,2,colour,'fill-opacity=".065"'),
  };
  const edges = [], faces = [], crossings = [];
  for (const [i,p] of corners.entries()) {
    for (let axis=0; axis<3; axis++) {
      const j = i ^ (1<<axis);
      if (i >= j) continue;
      // Meet the silhouette at bridge height, even after a camera turn.
      const [x,y] = c.pt(p), [u,v] = c.pt(corners[j]);
      if ((y<bridgeY)!==(v<bridgeY)) crossings.push(x+(u-x)*(bridgeY-y)/(v-y));
      const visible = p.some((value,k) => k !== axis && value*c.eye[k] > (perspective ? 1/7 : 0));
      edges.push(c.line([p,corners[j]], visible ? soft : "var(--edge)",visible ? 1.8 : 1.2,
        "none", visible ? "" : 'stroke-dasharray="4 5"'));
    }
  }
  for (let axis=0; axis<3; axis++) {
    const a = 1<<((axis+1)%3), b = 1<<((axis+2)%3);
    const i = c.eye[axis] > 0 ? 1<<axis : 0;
    faces.push(c.line([i,i+a,i+a+b,i+b].map(k=>corners[k]),"none",0,colour,
      'fill-opacity="'+[.055,.03,.09][axis]+'"'));
  }
  return {edge:round((side ? Math.min : Math.max)(...crossings)),svg:faces.join("")+edges.join("")};
}

// The totals remain visible when net heat flow has stopped. A positive
// reading always means heat received by this cell, in either direction.
function heatLabel(q) {
  if (q===0) return "Heat 0.000 kJ";
  const amount = Math.abs(q);
  return (q>0 ? "Heat in +" : "Heat out −") + (amount<1 ? small(amount)+" J" : small(amount/1000)+" kJ");
}

// A common slow-motion scale. Unit normal components get the physical
// standard deviation v_rms/√d before conversion to box half-widths.
export const flightStep = (rms,seconds,dim=3) => seconds*rms/(Math.sqrt(dim)*540);

function cell(c, side, s, reading, distance, light, perspective) {
  const centre = side ? 395 : 115;
  const [n,T,U,q,rms] = side ? [s.nb,s.tb,s.ub,s.q,s.vb] : [s.na,s.ta,s.ua,-s.q,s.va];
  const gas = side ? "Argon" : "Helium";
  const heat = heatLabel(q), entropy = signedEntropy(side ? s.dsb : s.dsa,s.ds);
  const colour = "rgb(" + thermalRGB(T,light) + ")";
  const planar = s.dim===2;
  const box = chamber(c,centre,side,colour,planar,perspective);
  const tail = flightStep(rms,.055,s.dim);
  const dots = tracks[side].slice(0,Math.round(n*30)).map(track => {
    const at = d => c.pt(track.map(([x,v],k)=>planar && k===1 ? 0 : .955*bounce(x+v*d)));
    const [x,y] = at(distance);
    return stroke("M"+at(distance-tail).join(" ")+"L"+x+" "+y,colour,2,"none",'opacity=".38"')
      + '<circle cx="'+x+'" cy="'+y+'" r="3.3"/>';
  });
  const svg = '<g class="contact-cell">'+box.svg+'<g fill="'+colour+'">'+dots.join("")+'</g>'
    + label(centre,19,(side ? "B · " : "A · ")+gas,side ? cold : hot,20)
    + label(centre,46,reading+" K",ink,25)
    + label(centre,247,"U = "+(U/1000).toFixed(2)+" kJ",soft,20)
    + label(centre,275,heat,ink,21)
    + label(centre,303,"ΔS "+entropy,ink,21)+'</g>';
  const description = `${gas} ${reading} K. ${heat}. Entropy change ${entropy}.`;
  return {edge:box.edge,svg,description};
}

// Integrate the varying thermal speed for repeatable slide frames. Live
// playback supplies its own accumulated distances so atoms can move while
// the viewer holds the heat transfer fixed.
function travel(v0,v,t,dim) {
  return flightStep((2/3)*(v0*v0 + v*v0 + v*v)/(v0+v),t*6,dim);
}
export function contactSpace({gas:s, path, t, camera, light, flights}) {
  const projection = s.dim===2 ? front : camera ?? front;
  const views = [0,1].map(()=>scene(projection,[0,0,0],7));
  const initial = path.states[0];
  const distances = flights ?? [travel(initial.va,s.va,t,s.dim),travel(initial.vb,s.vb,t,s.dim)];
  const [ta,tb] = pair(s.ta,s.tb);
  const a = cell(views[0],0,s,ta,distances[0],light,projection.perspective);
  const b = cell(views[1],1,s,tb,distances[1],light,projection.perspective);
  const equal = s.ta === s.tb;
  const apart = !equal && t===0;
  const sign = s.ta > s.tb ? 1 : -1;
  const direction = apart ? "Separated" : equal ? "No net heat" : sign > 0 ? "A → B" : "B → A";
  const bridge = "M"+a.edge+" 0H"+(apart ? "235M275 0H" : "")+b.edge;
  const link = stroke(bridge,soft,17)+stroke(bridge,paper,14)
    + (apart ? stroke("M235 -11v22M275 -11v22M235 0l33 -22",ink,3) : equal ? "" : '<g transform="translate(255 0) scale('+sign+' 1)">'
      + stroke("M-24 0H24m-8 -6 8 6 -8 6",ink,2.8)+"</g>");
  const description = `${s.dim}D. ${a.description} ${b.description} ${direction}.`;
  const target = apart && flights ? '<rect class="thermal-switch" x="217" y="-42" width="76" height="88" fill="transparent"><title>Connect gases</title></rect>' : "";
  const model = '<g class="thermal-contact">'+a.svg+b.svg+'<g transform="translate(0 '+bridgeY+')">'+link
    +label(255,-32,apart ? "" : equal ? "No net" : "Heat",soft,18)
    +label(255,37,apart ? "Isolated" : equal ? "flow" : direction,ink,18)+target+'</g></g>';
  return {c:views[0],model,description,labels:[]};
}

export function contactStage(frame) {
  const {model,description} = contactSpace({...frame,camera:projectionCamera(frame.depth ?? true,frame.camera)});
  return '<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">'+description+'</desc>'+model+'</g>';
}
