import { define, range, choice } from "./kit/define.js";
import { expansion, mixingEntropy } from "../js/mixing.js";
import { axes, timeAxis } from "./stat-axes.js";
import { ink, soft, hot, cold, label, stroke, round } from "./space.js";

const modes = [["vacuum","Vacuum"],["distinct","Two gases"],["same","Same gas"]];
const duration = 6;
const amount = x => +(100*x).toFixed(2)+"%";
const signed = v => (v<-.005 ? "−":v>.005 ? "+":"")+Math.abs(v).toFixed(2);

function stage({t,x,particles,mode,na,nb,la,lb,count}) {
  const cut = round(33+444*x), left = la+lb, distinct = mode==="distinct";
  const wall = "M33 45H477V267H33Z";
  const partition = stroke("M"+cut+" 45V267",t ? soft:ink,t ? 1.5:4,"none",t ? 'stroke-dasharray="6 5"':"")
    +stroke("M"+(cut-7)+" 36l7 9 7 -9Zm0 240 7 -9 7 9Z",ink,1,ink);
  const r = mode==="vacuum" ? Math.min(5.8,Math.sqrt(444*222*x/count)*.3):5.6;
  // The count is determined by the centre of a point particle. Clip
  // enlarged symbols at walls instead of shifting the centres inwards.
  const bounds = t ? [[33,477]] : [[33,cut],[cut,477]];
  const dots = bounds.map(([left,right],i)=>{
    const clip = `<defs><clipPath id="mixing-${i}"><rect x="${left}" y="45" width="${right-left}" height="222"/></clipPath></defs>`;
    const symbols = particles.map(({a,u,v})=>{
      if (!t && a!==(i===0)) return "";
      const cx = 33+444*u, cy = round(45+222*v);
      return `<circle cx="${cx}" cy="${cy}" r="${round(r)}" fill="${a || !distinct ? hot:cold}" opacity=".92"/>`;
    }).join("");
    return clip+`<g clip-path="url(#mixing-${i})">${symbols}</g>`;
  }).join("");
  const details = distinct
    ? label(123,304,"Gas A · "+na,hot,21)+label(387,304,"Gas B · "+nb,cold,21)
    : label(255,304,(mode==="same" ? "One species · ":"Free expansion · ")+count+" particles",hot,20);
  return label(33,24,"Left · "+left,ink,21,"start")+label(255,24,t ? "Open":"Partition",soft,19)
    +label(477,24,"Right · "+(count-left),ink,21,"end")
    +stroke(wall,soft,2,"var(--well)")+partition+dots+details;
}

function limit({mode,x,ds,count}) {
  const {grid,curve,dot} = axes({x:[20,80],y:[0,1.8],xlabel:"Initial left volume (%)",ylabel:"ΔS / (N kB)",
    title:"Equilibrium gain",value:(ds/count).toFixed(3)+" per particle",yticks:[0,.4,.8,1.2,1.6]});
  const lines = modes.map(([m],i)=>{
    const values = Array.from({length:121},(_,j)=>[20+j/2,mixingEntropy(m,1,.2+j/200)]);
    return curve(values,[hot,cold,soft][i],mode===m ? 4:2,mode===m ? "":'stroke-dasharray="6 5"');
  }).join("");
  return grid+lines+dot(x*100,ds/count,ink,6.5);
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
    count:choice("Particles",[[40,"40"],[80,"80"],[160,"160"]],80,{whole:true}),
  },
  clock:{end:duration,step:.02,pace:()=>.36,unit:"crossings"},
  simulate:expansion,
  plots:["entropy","occupancy"],plotLabels:["Entropy","Occupancy"],stageLabel:"Box",
  pictures:{stage,chart:(f,key)=>key==="occupancy" ? occupancy(f):limit(f)},
  resultTitle:"From partition to equilibrium",
  info({mode,count,x,na,nb,la,lb,ds,change,t},plot) {
    const distinct = mode==="distinct", vacuum = mode==="vacuum";
    const rows = distinct ? [["Gas A on left",la+" / "+na],["Gas B on left",lb+" / "+nb]]
      : [["Particles on left",String(la+lb)],["Particles on right",String(count-la-lb)]];
    const formula = vacuum ? "−"+count+" ln("+x.toFixed(2)+")":distinct ? count+" × "+(ds/count).toFixed(5):"0";
    return {
      variables:[["N","Total",String(count)],["x","Left volume",amount(x)],["L","On left",String(la+lb)],["R","On right",String(count-la-lb)]],
      substitution:"ΔS/kB = "+formula+(mode==="same" ? "":" ≈ "+ds.toFixed(2)),
      rows:[...rows,["Measured ΔS (two regions)",signed(change)+" kB"],["Equilibrium ΔS",ds.toFixed(2)+" kB"],
        ["Heat and work","0 J"],["Temperature change","0 K"]],
      caption:t ? "Dashed line marks the old partition":"Play to remove the partition",
      legend:plot==="occupancy" ? [[distinct ? "Gas A":"Gas",hot],...(distinct ? [["Gas B",cold]]:[]),["Uniform",soft]]
        : [["Vacuum",hot],["Two gases",cold],["Same gas",soft]],
      note:"The equation gives the equilibrium gain. The two-region estimate fluctuates as particles cross the line. "+
        (distinct ? "Each gas spreads into the whole box.":vacuum ? "Free expansion adds accessible volume.":"Particles of one species carry no label of origin, so mixing adds no bulk entropy."),
      description:`Partition ${t ? "removed":"in place"}. ${modes.find(([key])=>key===mode)[1]} experiment. ${la+lb} particles on the left and ${count-la-lb} on the right.`,
    };
  },
  presets:[["Left 20%",{left:20}],["Half",{left:50}],["Left 80%",{left:80}]],
  tryIt:"Set the left volume to half. Compare two different gases with one gas next to a vacuum. Why are the equilibrium gains equal? Now choose Same gas.",
  guide:`<h2>Gibbs paradox</h2><p>Think of equal-temperature ideal gases with equal molecular mass. If both chambers are filled they start at equal pressure and number density. Left volume fraction x then equals the fraction of all particles initially on the left. At fixed temperature each distinct species gains NᵢkB ln(V/Vᵢ) when it spreads from Vᵢ into the full volume V.</p>
    <p>In a vacuum experiment only the left gas expands. With identical gases the one species has occupied the entire box from the start. Assigning colours according to origin would predict a spurious mixing entropy. The bulk formula neglects finite-size corrections from initially fixed counts.</p>
    <h3>Following the particles</h3><p>The flat box has unit width and half that height. Point particles have independent Gaussian velocity components and bounce elastically. A crossing is the time to travel one width at the root-mean-square speed along one axis. Positions are projections into the plane. The particles do not interact, and their individual speeds stay constant.</p>
    <p>The dashed line still divides the measured regions. Estimate their entropy by summing −n ln[n/(Nᵢ f)] over each species and region, where n is the local count, f is its volume fraction and Nᵢ the species total. Empty terms vanish. Subtract the initial value. This coarse estimate in units of kB can decrease during fluctuations. Fine-grained dynamics remain reversible.</p>
    <p>Reference · D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 2, mixing ideal gases.</p>`,
  tex:String.raw`\Delta S_{\rm eq}= k_{\rm B}\sum_i N_i\ln\frac{V}{V_i}`,
  formula:"Equilibrium entropy gain equals kB times the sum over species of Ni ln(V/Vi).",
});
