import { define, range, choice } from "./kit/define.js";
import { expansion, mixingEntropy, places, largest, fillOf } from "../js/mixing.js";
import { diameter } from "../js/discs.js";
import { axes, timeAxis } from "./stat-axes.js";
import { statistics } from "./mixing-plots.js";
import { meetings } from "../js/discs.js";
import { symbol, most } from "./cloud.js";
import { lensFor, solidBox } from "./box.js";
import { ink, soft, hot, cold, label, stroke, round } from "./space.js";

const modes = [["vacuum","Vacuum"],["distinct","Two gases"],["same","Same gas"]];
const duration = 6;
const amount = x => +(100*x).toFixed(2)+"%";
const gain = (n,share) => whole(n)+" ln(1/"+share.toFixed(2)+")";
const whole = n => n.toLocaleString("en-GB");
const hundredths = v => v.toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
const signed = v => (v<-.005 ? "−":v>.005 ? "+":"")+hundredths(Math.abs(v));
const warmth = v => (v<-.0005 ? "−":v>.0005 ? "+":"")+Math.abs(100*v).toFixed(1)+"%";
// Following each collision takes far longer than free flight.
// Larger ones collide more often.
const ceiling = p => p.collide!=="on" ? 1e6 : p.attract>0 ? 1000 : +(10000/Math.max(1,Math.min(p.size,largest(p)))).toPrecision(2);
// How far the clock can be speeded up, in powers of two, before this is more than a browser can follow.
function fastest(p) {
  const fill = fillOf(Math.min(p.size,largest(p)),+p.dim), d = diameter(p.count,+p.dim,fill);
  const work = p.collide==="on" ? p.count*(10+meetings(p.count,d,+p.dim))*(p.attract>0 ? 8 : 1)/2e6 : p.count/2e6;
  return Math.max(0,Math.min(6,Math.floor(-Math.log2(work))));
}
const percent = v => +(100*v).toPrecision(2)+"%";

function stage(frame) {
  const {t,x,start,radius,mode,na,nb,la,lb,count,canvas,lens} = frame;
  let {u,v} = frame;
  const cut = round(33+444*x), left = la+lb, distinct = mode==="distinct";
  const wall = "M33 45H477V267H33Z";
  const partition = stroke("M"+cut+" 45V267",t ? soft:ink,t ? 1.5:4,"none",t ? 'stroke-dasharray="6 5"':"")
    +stroke("M"+(cut-7)+" 36l7 9 7 -9Zm0 240 7 -9 7 9Z",ink,1,ink);
  // The count is determined by the centre of a point particle. Clip
  // enlarged symbols at walls instead of shifting the centres inwards.
  const bounds = t ? [[33,477]] : [[33,cut],[cut,477]];
  if (!lens && !(canvas && count>most)) ({u,v} = places({t,start,na,u,v}));
  const at = i => [33+444*u[i],round(45+222*v[i])];
  const span = i => t ? [0,count] : i ? [na,count] : [0,na];
  const paint = (from,to,colour) => {
    if (to<=from) return "";
    if (count<=most) return Array.from({length:to-from},(_,k)=>{
      const [cx,cy] = at(from+k);
      return `<circle cx="${cx}" cy="${cy}" r="${round(radius)}" fill="${colour}" opacity=".92"/>`;
    }).join("");
    let d = "";
    for (let i=from;i<to;i++) { const [cx,cy] = at(i); d += "M"+round(cx)+" "+cy+"h0"; }
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${(2*radius).toFixed(3)}" stroke-linecap="round"/>`;
  };
  // The live page draws a large number on a canvas instead.
  const dots = lens || canvas && count>most ? "" : bounds.map(([left,right],i)=>{
    const clip = `<defs><clipPath id="mixing-${i}"><rect x="${left}" y="45" width="${right-left}" height="222"/></clipPath></defs>`;
    const [from,to] = span(i), swap = Math.min(to,Math.max(from,na));
    const symbols = paint(from,swap,hot)+paint(swap,to,distinct ? cold : hot);
    return clip+`<g clip-path="url(#mixing-${i})">${symbols}</g>`;
  }).join("");
  const details = distinct
    ? label(123,304,"Gas A · "+whole(na),hot,21)+label(387,304,"Gas B · "+whole(nb),cold,21)
    : label(255,304,(mode==="same" ? "One species · ":"Free expansion · ")+whole(count)+" particles",hot,20);
  return label(33,24,"Left · "+whole(left),ink,21,"start")+label(255,24,t ? "Open":"Partition",soft,19)
    +label(477,24,"Right · "+whole(count-left),ink,21,"end")
    +(lens ? solidBox(frame,canvas && count>most) : stroke(wall,soft,2,"var(--well)")+partition+dots)+details;
}

// Discs are drawn to scale. Symbols for points have a size that suits their number.
// Without a camera a box in three dimensions is seen from the front.
function sized(f) {
  const {lens,zoom=444} = f.dims===3 && f.camera ? lensFor(f.camera) : {};
  return {...f,lens,radius:f.diameter ? zoom*f.diameter/2 : symbol(f.count,f.mode==="vacuum" ? f.x : 1)};
}

const tones = {vacuum:hot,distinct:cold,same:soft};
function limit({mode,x,ds,count,change}) {
  const now = change/count, {x:across,y:up,grid,curve,dot} = axes({x:[20,80],y:[0,1.8],xlabel:"Initial left volume (%)",ylabel:"ΔS / (N kB)",
    title:"Entropy gain",value:"Now "+(now<-.0005 ? "−":"")+Math.abs(now).toFixed(3)+" · equilibrium "+(ds/count).toFixed(3),yticks:[0,.4,.8,1.2,1.6]});
  const lines = modes.map(([m])=>{
    const values = Array.from({length:121},(_,j)=>[20+j/2,mixingEntropy(m,1,.2+j/200)]);
    return curve(values,tones[m],mode===m ? 4:2,mode===m ? "":'stroke-dasharray="6 5"');
  }).join("");
  // The gas as it is now climbs from 0 to the ring on the curve. A crowd pushed
  // together by hand can lie below the plot, and then an arrow points to it.
  const place = across(100*x), low = now<-.02;
  const climb = low ? "":stroke("M"+place+" "+up(0)+"V"+up(now),tones[mode],5,"none",'opacity=".55" stroke-linecap="round"');
  const ring = `<circle class="target" cx="${place}" cy="${up(ds/count)}" r="9" fill="none" stroke="${ink}" stroke-width="2"/>`;
  const marker = low ? stroke("M"+(place-7)+" "+(up(0)-24)+"h14l-7 11Z",ink,1,ink,'class="now"')
    :dot(100*x,now,ink,5.5).replace("<circle","<circle class=\"now\"");
  return grid+lines+climb+ring+marker;
}

function occupancy({mode,trace,x,t,la,lb,na,nb,count,window}) {
  const distinct = mode==="distinct";
  const end = Math.max(duration,trace.at(-1).t), bounds = window ?? [end-duration,end];
  const {grid,curve,dot} = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,100],ylabel:"On the left (%)",
    title:"Fraction on the left",value:"Uniform · "+amount(x)});
  const fraction = ({la,lb}) => distinct ? 100*la/na:100*(la+lb)/count;
  // Particles move between recorded samples. At the live edge show the
  // current counts on the last tick until the next full step is recorded.
  const last = {t:Math.min(t,bounds[1]),la,lb};
  const frames = trace.filter(s=>s.t>=bounds[0]-1e-9 && s.t<last.t);
  frames.push(last);
  return grid+curve(bounds.map(v=>[v,x*100]),soft,2,'stroke-dasharray="6 5"')
    +curve(frames.map(s=>[s.t,fraction(s)]),hot,2.6)+dot(last.t,fraction(last),hot)
    +(distinct ? curve(frames.map(s=>[s.t,100*s.lb/nb]),cold,2.6)+dot(last.t,100*last.lb/nb,cold):"");
}

export const mixing = define({
  name:"mixing",tab:"Mixing",title:"Free expansion and mixing",stats:true,
  line:"Lift a partition in an insulated box. Does removing it change the entropy if both sides hold the same gas?",
  params:{
    mode:choice("Preparation",modes,"distinct"),
    left:range("Initial left volume",[20,80,5],50,{unit:"%",whole:true}),
    count:range("Particles",[4,1e6,1],80,{whole:true,log:true,limits:p=>[4,ceiling(p)],
      hint:p=>"4 to "+whole(ceiling(p))+(p.collide==="on" ? " with collisions":"")}),
    dim:choice("Space",[["2","2D"],["3","3D"]],"2"),
    collide:choice("Particle collisions",[["off","Off · points"],["on","On · solid"]],"off"),
    size:range("Particle size",[.2,2.8,.05],1,{text:v=>v.toFixed(2)+"×",off:p=>p.collide!=="on",limits:p=>[.2,largest(p)],
      hint:p=>p.collide==="on" ? "Collision radius "+percent(diameter(p.count,+p.dim,fillOf(p.size,+p.dim))/2)+" of the box length, filling "+percent(fillOf(p.size,+p.dim))+" of the box"
        :"Needs collisions. Points have no size"}),
    // A well holds more neighbours in three dimensions, so a shallower one already binds.
    attract:range("Attraction",[0,1,.1],0,{text:v=>v ? v.toFixed(1)+" kT":"Off",off:p=>p.collide!=="on",limits:p=>[0,p.dim==="3" ? .5 : 1],
      hint:p=>p.collide==="on" ? "Depth of the well around each "+(p.dim==="3" ? "sphere":"disc"):"Needs collisions, or points would clump together"}),
    launch:choice("Starting speeds",[["thermal","Thermal"],["equal","All equal"]],"thermal"),
    pace:range("Playback speed",[0,6,1],0,{whole:true,text:v=>2**v+"×",limits:p=>[0,fastest(p)],
      hint:p=>fastest(p) ? "Up to "+2**fastest(p)+"× for this gas":"Fewer particles can run faster"}),
    compute:choice("Computation",[["auto","Auto"],["js","JavaScript"],["rust","Rust"],["gpu","WebGL 2"]],"auto"),
  },
  // The closed box is half of the comparison, so wait for Play.
  waits:true,
  solid:params=>params.dim==="3",
  touches:sized,
  computed:(frame,drawn)=>"Computation · "+frame.engine+" moves"+(drawn ? ", "+drawn+" draws":""),
  clock:{end:duration,step:.02,pace:p=>.36*2**p.pace,unit:"crossings"},
  simulate:expansion,
  plots:["entropy","occupancy",...Object.keys(statistics)],plotLabels:["Entropy","Occupancy",...Object.values(statistics).map(s=>s.label)],stageLabel:"Box",
  pictures:{stage:f=>stage(sized(f)),cloud:sized,chart:(f,key)=>key==="occupancy" ? occupancy(f):statistics[key]?.chart(f) ?? limit(f)},
  resultTitle:"From partition to equilibrium",
  info(frame,plot) {
    const {mode,count,x,na,nb,la,lb,ds,change,t,diameter,warming,extra,touched,added,params} = frame, own = statistics[plot]?.info(frame);
    const body = params.dim==="3" ? "sphere":"disc", interacting = diameter>0, attracted = interacting && params.attract>0;
    const distinct = mode==="distinct", vacuum = mode==="vacuum";
    const rows = distinct ? [["Gas A on left",whole(la)+" / "+whole(na)],["Gas B on left",whole(lb)+" / "+whole(nb)]]
      : [["Particles on left",whole(la+lb)],["Particles on right",whole(count-la-lb)]];
    const formula = vacuum ? gain(count,x):distinct ? gain(na,x)+" + "+gain(nb,1-x):"0";
    return {
      variables:[["N","Total",whole(count)],["x","Left volume",amount(x)],["L","On left",whole(la+lb)],["R","On right",whole(count-la-lb)]],
      substitution:"ΔS/kB = "+formula+(mode==="same" ? "":" ≈ "+hundredths(ds)),
      rows:[...own?.rows ?? [],...rows,["Measured ΔS (two regions)",signed(change)+" kB"],[interacting ? "Equilibrium ΔS (ideal)":"Equilibrium ΔS",hundredths(ds)+" kB"],
        ...(extra && !attracted ? [["Added by "+body+" volume",signed(extra)+" kB"]]:[]),
        touched ? ["Energy added by hand",signed(added)+" kT"]:["Heat and work","0 J"],
        ["Temperature change",interacting || touched ? warmth(warming):"0 K"]],
      caption:t ? "Dashed line marks the old partition":"Play to remove the partition",
      legend:own?.legend ?? (plot==="occupancy" ? [[distinct ? "Gas A":"Gas",hot],...(distinct ? [["Gas B",cold]]:[]),["Uniform",soft]]
        : [["Vacuum",hot],["Two gases",cold],["Same gas",soft],["This gas now",ink]]),
      note:own ? (touched ? "You have changed this gas by hand, and counting starts again from there. ":"")+own.note : (touched ? "You have changed this gas by hand. The equilibrium value is for the gas before that. ":"")+(interacting ? "The equation and the two-region estimate are for an ideal gas. "+
        (distinct ? body[0].toUpperCase()+body.slice(1)+"s of one size gain the same by mixing.":mode==="same" ? "One gas at one density gains nothing, with or without collisions.":
          "As the "+body+"s spread out, each one blocks a smaller share of the space.")+
        (attracted ? " Attraction turns motion into bonds and back, so the temperature moves."+(vacuum ? " Free expansion breaks bonds and cools the gas. The entropy rows leave out both effects.":""):"")
        :"The equation gives the equilibrium gain. The two-region estimate never rises above it. "+
        (distinct ? "Each gas spreads into the whole box. Once mixed, chance unevenness keeps the estimate about 1 kB lower on average.":
          vacuum ? "Free expansion adds accessible volume. Once spread out, chance unevenness keeps the estimate about ½ kB lower on average.":
          "Particles of one species carry no label of origin, so mixing adds no bulk entropy. A negative estimate is only chance unevenness, about ½ kB on average for any number of particles and negligible in a real gas.")),
      description:`${params.dim==="3" ? "Three-dimensional box. ":""}Partition ${t ? "removed":"in place"}. ${modes.find(([key])=>key===mode)[1]} experiment. ${la+lb} particles on the left and ${count-la-lb} on the right.`,
    };
  },
  presets:[["Left 20%",{left:20}],["Half",{left:50}],["Left 80%",{left:80}]],
  tryIt:"Set the left volume to half. Compare two different gases with one gas next to a vacuum. Why are the equilibrium gains equal? Now choose Same gas. Then open Occupancy, pick Move and push a crowd to one side. What happens when you let go? For the arrow of time, open Return and choose Vacuum with 8 particles at 64× playback.",
  guide:`<h2>Gibbs paradox</h2><p>Think of equal-temperature ideal gases with equal molecular mass. If both chambers are filled they start at equal pressure and number density. Left volume fraction x then equals the fraction of all particles initially on the left. At fixed temperature each distinct species gains NᵢkB ln(V/Vᵢ) when it spreads from Vᵢ into the full volume V.</p>
    <p>In a vacuum experiment only the left gas expands. With identical gases the one species has occupied the entire box from the start. Assigning colours according to origin would predict a spurious mixing entropy. The bulk formula neglects finite-size corrections from initially fixed counts.</p>
    <h3>Following the particles</h3><p>The box has unit width and half that height. In 3D it is also half as deep. Point particles have independent Gaussian velocity components and bounce elastically. A crossing is the time to travel one width at the root-mean-square speed along one axis. By default the particles do not interact, and their individual speeds stay constant.</p>
    <h3>Collisions and attraction</h3><p>With collisions on, the particles are hard discs, or spheres in 3D, drawn to scale. At the usual size they fill 5% of the box together. Particle size changes their radius, up to what still finds room on the crowded side at the start. Their volume plays the part of b in the van der Waals equation. In free expansion it adds to the entropy gain, since they leave each other more room. Energy is conserved, and without attraction the temperature cannot change.</p>
    <p>Attraction adds a square well out to 1.5 diameters, with a depth in units of kB times the initial temperature. It plays the part of a. Spreading out breaks bonds, which takes energy from the motion, so a free expansion now cools the gas. Each side settles behind the partition before the clock starts. Collisions also slow the mixing, and more so for many small particles.</p>
    <p>The entropy of an ideal gas depends only on the volume ratio, so 2D and 3D have the same gain. The corrections for volume and attraction differ. In 3D turn the box by dragging it, or with the arrow keys.</p>
    <h3>By hand</h3><p>Heat and Cool make the particles under the brush faster or slower for as long as you press. Move carries them, and time stands still until you let go. Solid particles cannot pass into each other, and a closed partition cannot be crossed. The energy that you add is counted in units of kB times the temperature at the start, written kT. Free particles keep the speed that you give them. With collisions they share it, and the whole gas warms. Pushing a crowd to one side lowers the two-region estimate, and it recovers as the gas spreads again.</p>
    <p>Above 500 particles the box is drawn as a fine cloud. When the particles outnumber the pixels, brightness shows their density.</p>
    <p>The dashed line still divides the measured regions. Estimate their entropy by summing −n ln[n/(Nᵢ f)] over each species and region, where n is the local count, f is its volume fraction and Nᵢ the species total. Empty terms vanish. Subtract the initial value. This coarse estimate in units of kB is largest when every species is spread evenly, where it equals the equilibrium gain. Chance unevenness can only lower it, by about ½ kB per species on average once mixed, whatever the number of particles. Same gas starts exactly even, so its estimate can only be zero or negative. Fine-grained dynamics remain reversible.</p>
    <h3>Statistics over time</h3><p>Fluctuations counts the particles on the left again and again. Speeds and H-theorem show what collisions do to the speeds: choose All equal under Starting speeds and compare collisions on and off. Collisions gives the mean free path, and Diffusion how far particles get from where they began. Playback speed runs the clock faster.</p>
    <p>Return is about Poincaré's objection to Boltzmann. Nothing stops the gas from going back to one side, and a few particles do so within minutes. Each further particle multiplies the wait, so for any real gas it exceeds the age of the universe. The return here is of the numbers on each side. Getting every place and speed back takes far longer still.</p>
    <p>Reference · D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 2, mixing ideal gases.</p>`,
  tex:String.raw`\Delta S_{\rm eq}= k_{\rm B}\sum_i N_i\ln\frac{V}{V_i}`,
  formula:"Equilibrium entropy gain equals kB times the sum over species of Ni ln(V/Vi).",
});
