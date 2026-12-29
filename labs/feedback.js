import { define, choice, range } from "./kit/define.js";
import { ink, soft, hot, cold, stroke, label, samples } from "./space.js";
import { axes } from "./stat-axes.js";
import { feedback } from "../js/feedback.js";

const fmt = v=>v.toFixed(3);
const percent = v=>(100*v).toFixed(1)+"%";

function stage(s) {
  let svg = label(15,25,"Chance of excitation",ink,20,"start")
    + label(494,25,"Before · "+percent(s.p),soft,18,"end");
  for (const [i,prior] of s.posterior.entries()) {
    const y = 52+i*101;
    const flip = s.swap && i===1;
    const final = flip ? 1-prior : prior;
    const chance = i ? s.report : 1-s.report;
    svg += label(15,y+10,"Report "+i+" · "+percent(chance)+" of trials",ink,18,"start")
      + label(494,y+10,flip ? "Swap on "+s.act : "Keep levels",flip ? hot : soft,18,"end");
    for (const [j,p] of [prior,final].entries()) {
      const x = 15+267*j;
      svg += stroke("M"+x+" "+(y+37)+"h212","var(--grid)",16)
        + stroke("M"+x+" "+(y+37)+"h"+(212*p),j ? hot : cold,16)
        + stroke("M"+(x+106)+" "+(y+25)+"v24",soft,1.5)
        + label(x,y+68,(j ? "After   " : "Given report   ")+percent(p),j ? hot : cold,17,"start");
    }
    svg += stroke("M239 "+(y+37)+"h31l-8 -7m8 7l-8 7",soft,2);
  }
  return svg+stroke("M15 247H494","var(--edge)",1.5)
    +label(15,281,"New information from the copy",ink,19,"start")
    +label(494,281,"0 nats",cold,20,"end");
}

function chart(s,plot) {
  if (plot==="rounds") {
    const {grid,x,y} = axes({x:[-.5,1.5],y:[0,.7],xticks:[0,1],yticks:[0,.2,.4,.6],
      xtickLabel:i=>i ? "Copy" : "Read",xlabel:"Round",ylabel:"Nats or work / kT",title:"Each round",value:"Work out · "+fmt(s.work)+" kT"});
    return grid+s.rounds.map((r,i)=>[r.gain,r.work].map((value,j)=>{
      const centre = x(i)+(j ? 36 : -36), colour = j ? hot : cold;
      return stroke("M"+(centre-29)+" 258V"+y(value)+"h58V258",colour,1.4,colour,'fill-opacity=".62"')
        + label(centre,y(value)-7,fmt(value),colour,16);
    }).join("")).join("");
  }
  const {grid,curve,dot} = axes({x:[0,.5],y:[0,.7],xticks:[0,.1,.2,.3,.4,.5],yticks:[0,.2,.4,.6],
    xlabel:"Probability of a wrong report",ylabel:"Nats or work / kT",title:"Total over both rounds",value:"Gap · "+s.x.toFixed(2)+" kT"});
  const points = samples(100,t=>feedback({x:s.x,error:t/2,act:s.act}));
  return grid+curve(points.map(r=>[r.error,r.information]),cold,3,'stroke-dasharray="7 4"')
    +curve(points.map(r=>[r.error,r.work]),hot)
    +dot(s.error,s.information,cold,7)+dot(s.error,s.work,hot,4);
}

export const feedbackLab = define({
  name:"feedback",tab:"Feedback",title:"Information and work",stats:true,static:true,
  line:"Read a two-level system, copy the record and decide when to extract work.",
  tex:String.raw`\frac{W_{\rm out}}{k_{\rm B}T}=x(p-p_{\rm f})\leq I(X;Y)`,
  formula:"Work out / kT = x (p − final excitation) ≤ information from the readout",
  params:{
    x:range("Energy gap Δ / kT",[.1,5,.1],1),
    error:range("Report error",[0,.5,.01],0,{text:percent}),
    act:choice("Allow feedback on",[["read","Read"],["copy","Copy"],["never","Neither"]],"copy"),
  },
  presets:[["Perfect",{x:1,error:0,act:"copy"}],["Noisy",{x:1,error:.2,act:"copy"}],["Blind",{x:1,error:.5,act:"copy"}]],
  plots:["rounds","error"],plotLabels:["Rounds","Error"],stageLabel:"Readout",
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate(params) {
    const s = feedback(params);
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  pictures:{stage,chart},
  info(s) {
    return {
      variables:[["x","Gap / kT",s.x.toFixed(2)],["p","Initial",percent(s.p)],["pᶠ","Final",percent(s.final)],["I","Nats",fmt(s.information)]],
      substitution:"W / kT ≈ "+fmt(s.work)+" ≤ "+fmt(s.information),
      rows:[["Information gained",fmt(s.information)+" nats"],["Work out",fmt(s.work)+" kT"],["Unused bound",fmt(s.residual)+" kT"]],
      caption:"Readout branches · ticks mark 50%",
      legend:[["Information",cold],["Work out / kT",hot]],
      note:s.act==="never" ? "Without feedback the energy stays fixed, even with a perfect record." :
        s.swap ? "Only report 1 makes excitation more likely than the ground state. Swapping then extracts work on average." :
          "Even on report 1 the chance of excitation is at most half. A swap cannot improve the mean work.",
      description:"Report 1 occurs in "+percent(s.report)+" of trials. After feedback the overall excitation probability is "+percent(s.final)+".",
    };
  },
  resultTitle:"Both rounds",
  tryIt:"Choose Perfect. Move feedback from Read to Copy. Which bar moves in Rounds? Increase the error until even a report of 1 no longer justifies a swap.",
  guide:`<h2>One bit, two rounds</h2><p>A thermal system has energies 0 and Δ. Its initial chance of excitation is p = 1/(1 + exp(x)), where x = Δ/(kT). Reading the state leaves it unchanged. The same error probability applies in both directions. The copy repeats the first report, mistakes included. The bars show probabilities conditional on each report.</p>
    <h2>When to swap</h2><p>On report 1 a correct swap yields Δ and a mistaken swap costs Δ. The controller acts only if the former is more likely, which means the error is less than p. No heat enters between the read and the copy. Waiting costs nothing here.</p>
    <h2>One information budget</h2><p>Information in nats is the binary entropy of the report minus that of its error, using natural logarithms. A known copy adds zero. The work bound applies to the two rounds together. It excludes the costs of operating and resetting the memory. The unused bound measures the mean relative entropy of the final conditional states from the initial thermal law, in thermal units.</p>`,
});
