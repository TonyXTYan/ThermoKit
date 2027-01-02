import { ink, soft, hot, cold, paper, stroke, label, round, samples } from "./space.js";
import { pair, small } from "./contact-values.js";
import { speedDensity } from "./distributions.js";
import { entropyAt } from "../js/contact.js";
import { noteTable } from "./stat-axes.js";

const dashed = 'stroke-dasharray="6 5"';
const curve = (points, colour, width=2.5, attr="") =>
  stroke("M"+points.map(([x,y])=>round(x)+" "+round(y)).join("L"),colour,width,"none",attr);
const dot = ([x,y],colour,r=6,outline=paper) =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${colour}" stroke="${outline}" stroke-width="2"/>`;
const heading = (a,b,left=hot,right=cold) => label(10,23,a,left,19,"start")+label(500,23,b,right,19,"end");

// Keep the same calibrated axes during playback and while dragging sliders.
function grid(xs,ys,xTitle,yTitle) {
  const x = u => 70+410*(u-xs[0])/(xs.at(-1)-xs[0]);
  const y = v => 250-196*(v-ys[0])/(ys.at(-1)-ys[0]);
  const lines = xs.map(u=>curve([[x(u),54],[x(u),250]],"var(--line)",1)+label(x(u),273,u,soft,16))
    .concat(ys.map(v=>curve([[70,y(v)],[480,y(v)]],"var(--line)",1)+label(61,y(v),String(v).replace("-","−"),soft,16,"end")));
  return {x,y, svg:lines.join("") + label(275,305,xTitle)
    + '<g transform="translate(18 152) rotate(-90)">'+label(0,0,yTitle,ink,17)+'</g>'};
}

function slopes(s) {
  const cv = s.ca / s.na;
  const {x,y,svg} = grid([0,2,4,6,8,10,12],[-10,-5,0,5,10,15],"Energy per mole (kJ/mol)","Δs (J/(mol·K))");
  const along = t => 300*Math.exp(-10/cv)*(1-t) + (12000/cv)*t;
  noteTable(() => ({ columns:["point","Temperature (K)","Energy per mole (kJ/mol)","Entropy change (J/(mol K))"], rows:[...samples(144,along).map(T => ["",T]),["A",s.ta],["B",s.tb]].map(([name,T]) => [name,T,cv*T/1000,cv*Math.log(T/300)]) }));
  const point = T => [x(cv*T/1000), y(cv*Math.log(T/300))];
  function tangent(T,colour,attr) {
    const [u,v] = point(T);
    const slope = (y(1)-y(0))*1000/T/(x(1)-x(0));
    const line = d => [u+d,v+d*slope];
    return curve([[u,250],[u,v]],colour,1.4,dashed)
      +curve([line(-Math.min(68,u-70,(250-v)/-slope)),line(Math.min(68,480-u,(v-54)/-slope))],colour,3,attr);
  }
  const [a,b] = pair(1/s.ta,1/s.tb,5);
  return heading("A   "+a+" K⁻¹","B   "+b+" K⁻¹")
    +svg+curve(samples(144,t=>point(along(t))),ink)
    +tangent(s.ta,hot,"")+tangent(s.tb,cold,dashed)
    +dot(point(s.ta),hot,8)+dot(point(s.tb),cold,5);
}

function maximum({path,gas:s}) {
  const {x,y,svg} = grid([0,20,40,60,80,100],[-5,-4,-3,-2,-1,0],"Share of energy in B (%)","s − sₘₐₓ (J/(mol·K))");
  const [start,end] = path.states, total = start.ua+start.ub;
  const point = (u,ds) => [x(100*u/total), y((ds-end.ds)/(s.na+s.nb))];
  const numbers = (name,u,ds) => [name,100*u/total,(ds-end.ds)/(s.na+s.nb)];
  noteTable(() => ({ columns:["point","Share of energy in B (%)","s - s max (J/(mol K))"], rows:[...samples(400,t => total*(.5-.49999*Math.cos(Math.PI*t))).map(u => numbers("",u,entropyAt(path.params,u-start.ub))),numbers("start",start.ub,0),numbers("now",s.ub,s.ds),numbers("end",end.ub,end.ds)] }));
  const peak = point(end.ub,end.ds);
  // A zero-energy endpoint is singular. Clip the tails at the plot floor.
  const pts = samples(400,t=>{
    // Cosine spacing resolves the steep ends for unequal amounts.
    const u = total*(.5-.49999*Math.cos(Math.PI*t));
    return point(u,entropyAt(path.params,u-start.ub));
  });
  const low = pts.findIndex(p=>p[1]<=250), high = pts.findLastIndex(p=>p[1]<=250);
  const floor = (a,b) => [a[0]+(b[0]-a[0])*(250-a[1])/(b[1]-a[1]),250];
  const visible = [floor(pts[low-1],pts[low]),...pts.slice(low,high+1),floor(pts[high],pts[high+1])];
  return heading("ΔS = "+small(s.ds)+" J/K","Peak at "+s.eq.toFixed(1)+" K",ink,soft)
    +svg+curve([peak,[peak[0],250]],soft,1.5,dashed)+curve(visible,soft)
    +curve(samples(48,f=>point(start.ub+f*s.q,entropyAt(path.params,f*s.q))),hot,4)
    +dot(point(start.ub,0),paper,5,soft)
    +dot(peak,cold,10)+dot(point(s.ub,s.ds),hot);
}

function atoms(s) {
  const {x,y,svg} = grid([0,1,2,3,4,5],[0,1,2,3,4,5],"Speed (km/s)","Density (s/km)");
  const spread = [["A",s.va],["B",s.vb]];
  noteTable(() => ({ columns:["gas","Speed (km/s)","Density (s/km)"], rows:spread.flatMap(([name,rms]) => samples(220,f => [name,5*f,speedDensity(5*f,rms/1000/Math.sqrt(s.dim),s.dim)])) }));
  function distribution(rms,colour,attr) {
    const sigma = rms/1000/Math.sqrt(s.dim);
    const point = v => [x(v),y(speedDensity(v,sigma,s.dim))];
    const mark = point(rms/1000);
    return curve(samples(220,f=>point(5*f)),colour,2.7,attr)
      +curve([[mark[0],250],mark],colour,1.5,dashed)+dot(mark,colour,5);
  }
  return heading("A   "+s.va.toFixed(0)+" m/s","B   "+s.vb.toFixed(0)+" m/s")
    +svg+distribution(s.va,hot,"")+distribution(s.vb,cold,dashed);
}

export function contactChart(frame,plot) {
  const body = plot==="equilibrium" ? maximum(frame) : plot==="atoms" ? atoms(frame.gas) : slopes(frame.gas);
  return '<g class="contact-chart" stroke-linejoin="round">'+body+'</g>';
}
