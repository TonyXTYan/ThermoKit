import { define, range, choice } from "./kit/define.js";
import { suspension } from "../js/brownian.js";
import { axes } from "./stat-axes.js";
import { ink, soft, hot, cold, paper, label, stroke, round } from "./space.js";

const duration = 6;
const fixed = v => v.toFixed(3);
const radii = ({xy,tracers}) => Array.from({length:tracers},(_,i)=>Math.hypot(xy[2*i],xy[2*i+1]));

// A fixed, calibrated microscope field, not a reflecting container. Include
// tracers beyond this field in every ensemble average and distribution.
function stage({trace,tracers,xy,theory,params}) {
  const magnification = Number(params?.zoom ?? 1.5), scale = 20*magnification;
  const bar = magnification===1 ? 5 : magnification===1.5 ? 3 : 2;
  const x = u => round(255+scale*u), y = v => round(153-scale*v);
  const window = '<rect x="15" y="37" width="480" height="232" rx="4"/>';
  const clip = '<defs><clipPath id="microscope">'+window+'</clipPath></defs>';
  const panel = '<g fill="var(--well)" stroke="var(--edge)" stroke-width="1.5">'+window+'</g>';
  const path = "M"+trace.map(p=>x(p.x)+" "+y(p.y)).join("L");
  const dot = (u,v,r,colour,opacity=1)=>
    `<circle cx="${x(u)}" cy="${y(v)}" r="${r}" fill="${colour}" opacity="${opacity}"/>`;
  let cloud = "", visible = 0;
  for (let i=0;i<tracers;i++) {
    const u = xy[2*i], v = xy[2*i+1];
    if (Math.abs(u)*scale<=240 && Math.abs(v)*scale<=116) visible++;
    if (i) cloud += dot(u,v,3.3,soft,.78);
  }
  const ring = `<circle cx="255" cy="153" r="${round(scale*Math.sqrt(theory))}" fill="none" stroke="${cold}" stroke-width="2.3" stroke-dasharray="6 5"/>`;
  return label(15,23,"One track",hot,20,"start")+label(495,23,visible+" / "+tracers+" in view",soft,19,"end")
    +clip+panel+'<g clip-path="url(#microscope)" stroke-linejoin="round">'
    +cloud+ring+stroke(path,paper,5)+stroke(path,hot,2.4)
    +stroke("M247 153H263M255 145V161",ink,2)+dot(xy[0],xy[1],7.5,paper)+dot(xy[0],xy[1],5.5,hot)+"</g>"
    +stroke("M18 289v10m0 -5h"+(scale*bar)+"m0 -5v10",ink,2)+label(29+scale*bar,301,bar+" μm",ink,19,"start")
    +label(495,301,"RMS radius · "+Math.sqrt(theory).toFixed(2)+" μm",cold,19,"end");
}

function msdPlot({D,trace,time,msd,theory}) {
  const top = 24, beyond = trace.some(p=>p.msd>top);
  const {x,y,grid,curve,dot} = axes({x:[0,duration],y:[0,top],xlabel:"Time (s)",ylabel:"Mean r² (μm²)",
    title:"Ensemble mean",value:beyond ? "Some samples above scale":msd.toFixed(2)+" μm²",
    xticks:[0,1,2,3,4,5,6]});
  const measured = curve(trace.map(p=>[p.time,p.msd]),hot,2.5);
  const sample = msd>top ? stroke("M"+(x(time)-6)+" "+y(top)+"l6 -8 6 8Z",hot,1,hot):dot(time,msd,hot);
  return grid+curve([[0,0],[duration,4*D*duration]],cold)
    +'<defs><clipPath id="msd"><rect x="77" y="40" width="415" height="220"/></clipPath></defs>'
    +'<g clip-path="url(#msd)" stroke-linejoin="round">'+measured+'</g>'+dot(time,theory,cold,5)+sample;
}

function distribution(f) {
  const {theory,tracers} = f, range = 10;
  const {grid,curve} = axes({x:[0,range],y:[0,100],xlabel:"Distance from start (μm)",ylabel:"Within radius (%)",
    title:"Cumulative fraction",value:"t = "+f.time.toFixed(2)+" s",xticks:[0,2,4,6,8,10]});
  // Integrating the isotropic planar Gaussian gives 1 − exp(−r²/(4Dt)).
  const exact = Array.from({length:201},(_,i)=>{
    const r = range*i/200;
    return [r,theory ? -100*Math.expm1(-r*r/theory):100];
  });
  if (theory===0) return grid+curve(exact,cold,5)+curve([[0,100],[range,100]],hot,2);
  const steps = [[0,0]], distances = radii(f).sort((a,b)=>a-b);
  let percentage = 0;
  for (let i=0;i<tracers && distances[i]<=range;i++) {
    steps.push([distances[i],percentage]);
    percentage = 100*(i+1)/tracers;
    steps.push([distances[i],percentage]);
  }
  steps.push([range,percentage]);
  const radius = Math.sqrt(theory);
  return grid+curve(exact,cold,3.5)+curve(steps,hot,2)
    +curve([[radius,0],[radius,100]],cold,1.8,'stroke-dasharray="6 5"');
}

export const brownian = define({
  name:"brownian",keepTime:true,tab:"Brownian",title:"Brownian motion",stats:true,
  line:"Follow one suspended particle. Can you predict how far a cloud of them will spread in six seconds?",
  params:{
    bath:range("Bath temperature",[250,350,5],300,{unit:"K"}),
    radius:range("Particle radius",[.4,1,.05],.5,{unit:"μm",text:v=>v.toFixed(2)}),
    viscosity:range("Dynamic viscosity",[.8,1.6,.05],1,{unit:"mPa s",text:v=>v.toFixed(2)}),
    tracers:range("Independent tracers",[16,256,16],64,{whole:true}),
    zoom:choice("Magnification",[["1","1×"],["1.5","1.5×"],["3","3×"]],"1.5",{look:true,when:()=>false}),
  },
  clock:{end:duration,step:.02,pace:()=>.5,unit:"s"},
  simulate:suspension,
  plots:["msd","radius"],plotLabels:["Spread","Distance"],stageLabel:"Paths",
  pictures:{stage,chart:(f,key)=>key==="radius" ? distribution(f):msdPlot(f)},
  info(f,plot) {
    const {time,D,msd,theory,tracers} = f;
    const inside = radii(f).filter(r=>r<=Math.sqrt(theory)).length;
    return {
      variables:[["t","Time",time.toFixed(2)+" s"],["D","Diffusion",fixed(D)+" μm²/s"],
        ["N","Tracers",String(tracers)],["⟨r²⟩","Sample",msd.toFixed(2)+" μm²"]],
      substitution:"4 × "+D.toFixed(4)+" × "+time.toFixed(2)+" ≈ "+theory.toFixed(2)+" μm²",
      rows:[["Predicted mean r²",fixed(theory)+" μm²"],["Measured mean r²",fixed(msd)+" μm²"],
        ["Inside RMS circle",inside+" / "+tracers],["Predicted fraction",time ? "63.2%":"100%"],
        ["Measured D",time ? fixed(msd/(4*time))+" μm²/s":"Awaiting first step"]],
      caption:"Cross · start     Ring · predicted RMS",
      legend:[["Measured",hot],["Predicted",cold]],
      description:`Microscope view of ${tracers} simulated tracers after ${time} seconds. ${inside} within the predicted root-mean-square radius.`,
      note:plot==="radius" ? "Read the fraction closer to the origin than a given distance. The dashed line marks the predicted root-mean-square radius."
        : "The formula predicts the mean squared distance in the viewing plane. The measured value includes every particle, even those outside the field.",
    };
  },
  resultTitle:"Projected motion",
  presets:[["1×",{zoom:"1"}],["1.5×",{zoom:"1.5"}],["3×",{zoom:"3"}]],
  tryIt:"Compare small and large beads at the same time. Then raise the number of tracers. Does the measured curve follow the prediction more closely?",
  guide:`<h2>A random walk in a fluid</h2><p>Observe a planar projection of dilute, independent spherical tracers in a bulk fluid. All tracks start at the origin. Each represents a separate run. Symbols are enlarged for visibility, and the edge of the field is not a wall.</p>
    <h3>Drag and diffusion</h3><p>For a sphere with no slip, Stokes drag per unit speed is 6πηa, where η is the dynamic viscosity and a the particle radius. The Einstein relation divides kBT by this drag coefficient to obtain D. The sliders vary viscosity and temperature independently in a hypothetical liquid.</p>
    <h3>From one track to an ensemble</h3><p>At times long compared with momentum relaxation, each projected displacement component is Gaussian with variance 2Dt. We sample each coordinate at 20 ms intervals with that increment law. Lines join sampled points. A third, unobserved direction would add another 2Dt to the full mean squared distance.</p>
    <p>At t &gt; 0 the projected fraction within radius r is 1 − exp[−r²/(4Dt)]. At the root-mean-square radius this gives 1 − 1/e ≈ 63.2%. Divide the measured mean r² by 4t to estimate D.</p>
    <p>Reference · A. Einstein, <i>Annalen der Physik</i> 17, 549–560 (1905), sections 4 and 5.</p>`,
  tex:String.raw`\langle r^2\rangle=4Dt,\qquad D=\frac{k_{\rm B}T}{6\pi\eta a}`,
  formula:"Mean squared projected distance = 4 D t, with D = kB T / (6 π η a).",
});
