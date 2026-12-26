import { randomFrom } from "./kit/run.js";
import { scene, projectionCamera, isoPitch, ink, soft, paper, hot, cold, label, stroke, round } from "./space.js";
import { pair } from "./contact-values.js";
import { thermalRGB } from "./colour.js";

// The two cells are shown side by side, each about its own centre. The link
// between them carries heat only. All views project the same reflecting box.
const corners = Array.from({length:8}, (_,i) => [i&1 ? 1:-1, i&2 ? 1:-1, i&4 ? 1:-1]);
const tracks = [43, 89].map(seed => {
  const random = randomFrom(seed);
  const normal = () => Math.sqrt(-2*Math.log(1-random())) * Math.cos(2*Math.PI*random());
  return Array.from({length:120}, () => [0,1,2].map(() => [2*random(),normal()]));
});
const bounce = x => 1 - Math.abs(x - 4*Math.floor(x/4) - 2);

function cell(c, centre, side, n, T, reading, U, distance, light, perspective) {
  c.fit(corners, 204, 194, centre, 158);
  const colour = "rgb(" + thermalRGB(T, light) + ")";
  const edges = [], faces = [], crossings = [];
  for (const [i,p] of corners.entries()) {
    for (let axis=0; axis<3; axis++) {
      const j = i ^ (1<<axis);
      if (i >= j) continue;
      // Meet the silhouette at bridge height, even after a camera turn.
      const [x,y] = c.pt(p), [u,v] = c.pt(corners[j]);
      if ((y<158)!==(v<158)) crossings.push(x+(u-x)*(158-y)/(v-y));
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
  const dots = tracks[side].slice(0,Math.round(n*30)).map(track => {
    const at = d => c.pt(track.map(([x,v])=>.955*bounce(x+v*d)));
    const [x,y] = at(distance);
    return stroke("M"+at(distance-.067).join(" ")+"L"+x+" "+y,colour,2,"none",'opacity=".38"')
      + '<circle cx="'+x+'" cy="'+y+'" r="3.3"/>';
  });
  const edge = round((side ? Math.min : Math.max)(...crossings));
  const svg = '<g class="contact-cell">'+faces.join("")+edges.join("")+'<g fill="'+colour+'">'+dots.join("")+'</g>'
    + label(centre,23,side ? "B · Argon" : "A · Helium",side ? cold : hot,20)
    + label(centre,51,reading+" K",ink,25)
    + label(centre,286,(U/1000).toFixed(2)+" kJ",ink,23)+'</g>';
  return {edge,svg};
}

// A common slow-motion scale. Unit normal components get the physical
// standard deviation v_rms/√3 before conversion to box half-widths.
export const flightStep = (rms,seconds) => seconds*rms/(Math.sqrt(3)*540);

// Integrate the varying thermal speed for repeatable slide frames. Live
// playback supplies its own accumulated distances so atoms can move while
// the viewer holds the heat transfer fixed.
function travel(v0,v,t) {
  return flightStep((2/3)*(v0*v0 + v*v0 + v*v)/(v0+v),t*6);
}
export function contactSpace({gas:s, path, t, camera, light, flights}) {
  const projection = camera ?? { yaw:-45, pitch:-isoPitch, perspective:false };
  const views = [0,1].map(()=>scene(projection,[0,0,0],7));
  const initial = path.states[0];
  const distances = flights ?? [travel(initial.va,s.va,t),travel(initial.vb,s.vb,t)];
  const [ta,tb] = pair(s.ta,s.tb);
  const a = cell(views[0],115,0,s.na,s.ta,ta,s.ua,distances[0],light,projection.perspective);
  const b = cell(views[1],395,1,s.nb,s.tb,tb,s.ub,distances[1],light,projection.perspective);
  const equal = s.ta === s.tb;
  const apart = !equal && t===0;
  const sign = s.ta > s.tb ? 1 : -1;
  const direction = apart ? "Separated" : equal ? "No net heat" : sign > 0 ? "A → B" : "B → A";
  const bridge = "M"+a.edge+" 158H"+(apart ? "235M275 158H" : "")+b.edge;
  const link = stroke(bridge,soft,17)+stroke(bridge,paper,14)
    + (apart ? stroke("M235 147v22M275 147v22M235 158l33 -22",ink,3) : equal ? "" : '<g transform="translate(255 158) scale('+sign+' 1)">'
      + stroke("M-24 0H24m-8 -6 8 6 -8 6",ink,2.8)+"</g>");
  const description = "Helium "+ta+" K. Argon "+tb+" K. "+direction+".";
  const target = apart && flights ? '<rect class="thermal-switch" x="217" y="116" width="76" height="88" fill="transparent"><title>Connect gases</title></rect>' : "";
  const model = '<g class="thermal-contact">'+link+a.svg+b.svg
    +label(255,126,apart ? "" : equal ? "Equal T" : "Heat",soft,18)
    +label(255,195,apart ? "Isolated" : equal ? "Q̇ = 0" : direction,ink,18)+target+'</g>';
  return {c:views[0],model,description,labels:[]};
}

export function contactStage(frame) {
  const {model,description} = contactSpace({...frame,camera:projectionCamera(frame.depth,frame.camera)});
  return '<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">'+description+'</desc>'+model+'</g>';
}
