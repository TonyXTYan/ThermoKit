import { define, choice, range } from "./kit/define.js";
import { ink, soft, hot, cold, stroke, label, samples } from "./space.js";
import { axes } from "./stat-axes.js";
import { feedback } from "../js/feedback.js";
import { demon, pageLength, wipingCost } from "../js/demon.js";

const minus = s=>s.replace("-","−");
const fmt = (v,n=2)=>minus((Math.abs(v)<.5*10**-n ? 0 : v).toFixed(n));
const signed = v=>(v>0 ? "+" : "")+fmt(v);
const percent = v=>(100*v).toFixed(0)+"%";
const choices = {
  play:[["swap","Swap the levels"],["keep","Leave it"]],
  full:[["wipe","Wipe the page"]],
  wiped:[["new","Next page"]],
};

// Two levels a distance apart that grows with the gap, and a dot on one of them.
function atom(x,{gap,at=null,ghost=false}) {
  const high = 178-Math.min(62,26+10*gap), low = 178;
  return stroke("M"+(x-46)+" "+low+"h92M"+(x-46)+" "+high+"h92",ink,3)
    + (ghost ? [low,high].map(y=>'<circle cx="'+x+'" cy="'+(y-11)+'" r="9" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="3 4"/>').join("")
      : '<circle cx="'+x+'" cy="'+((at ? high : low)-11)+'" r="9.5" fill="'+(at ? hot : cold)+'"/>');
}
// The demon looks at what its sensor says, and smiles on a good page.
function face(x,y,mood) {
  const smile = 5*mood;
  return '<g transform="translate('+x+' '+y+')">'
    + stroke("M-17 -13Q-27 -22 -21 -34Q-17 -24 -7 -21M17 -13Q27 -22 21 -34Q17 -24 7 -21",hot,2,hot)
    + '<circle r="21" fill="'+hot+'"/>'
    + stroke("M-12 -9L-3 -5M12 -9L3 -5","var(--paper)",2.6,"none",'stroke-linecap="round"')
    + '<circle cx="-7" cy="-1" r="2.9" fill="var(--paper)"/><circle cx="7" cy="-1" r="2.9" fill="var(--paper)"/>'
    + stroke("M-8 "+(9-smile/2)+"Q0 "+(9+smile)+" 8 "+(9-smile/2),"var(--paper)",2.4,"none",'stroke-linecap="round"')+"</g>";
}
// One cell for each report on the page, marked by what the atom paid.
function notebook({atoms,phase}) {
  const wide = 24;
  return Array.from({length:pageLength},(_,i)=>{
    const a = atoms[i], x = 15+wide*i;
    const colour = !a || !a.swapped ? "var(--edge)" : a.gain>0 ? hot : cold;
    return '<rect x="'+x+'" y="252" width="21" height="27" rx="3" fill="'+(a?.swapped ? colour : "var(--well)")+'" fill-opacity="'+(a?.swapped ? .3 : 1)+'" stroke="'+colour+'" stroke-width="1.5"/>'
      + (a && phase!=="wiped" ? label(x+10.5,271,a.report ? "1" : "0",ink,16) : "");
  }).join("");
}

function stage(s) {
  const {atoms,phase,report,x,purse,paid} = s, last = atoms.at(-1);
  const net = purse-(paid ?? 0), mood = phase==="wiped" ? -1 : last?.swapped ? Math.sign(last.gain) : .4;
  let svg;
  if (phase==="play") {
    svg = label(15,25,"Atom "+(atoms.length+1)+" of "+pageLength,ink,20,"start")
      + atom(75,{gap:x,ghost:true})
      + face(168,163,mood)
      + '<rect x="142" y="52" width="106" height="60" rx="9" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5"/>'
      + stroke("M160 111l5 12l9 -12","var(--edge)",1.5,"var(--well)")
      + label(195,76,"Sensor says",soft,15)+label(195,101,report ? "1 · excited" : "0 · ground",report ? hot : cold,18);
  } else if (phase==="full") {
    svg = label(15,25,"The page is full",ink,20,"start")+face(56,118,.4)
      + label(98,104,"Wipe it before",soft,17,"start")+label(98,126,"you go on.",soft,17,"start")
      + label(15,184,"What will that cost?",ink,18,"start");
  } else {
    svg = label(15,25,"The bill",ink,20,"start")+face(222,64,net>0 ? 1 : -1)
      + [["Earned",signed(purse),purse<0 ? cold : hot],["Wiping",signed(-paid),cold],["Left",signed(net),net<0 ? cold : hot]].map(([name,value,colour],i)=>
        label(15,77+42*i,name,soft,18,"start")+label(178,77+42*i,value+" kT",colour,20,"end")).join("")
      + stroke("M15 131H178","var(--edge)",1.5);
  }
  if (last && phase!=="wiped") svg += '<g class="reveal">'+label(385,25,"Atom "+atoms.length+" was "+(last.excited ? "excited" : "in its ground state"),ink,17)
    + atom(318,{gap:x,at:last.excited})
    + (last.swapped ? stroke("M372 132h36l-8 -7m8 7l-8 7",soft,2)+atom(462,{gap:x,at:!last.excited}) : "")
    + label(385,214,last.swapped ? signed(last.gain)+" kT" : "Left alone",last.swapped ? last.gain>0 ? hot : cold : soft,last.swapped ? 24 : 18)+"</g>";
  else if (phase==="play") svg += label(385,104,"An excited atom pays you",soft,17)+label(385,127,fmt(x,1)+" kT if you swap it.",soft,17)
    + label(385,163,"Any other costs you",soft,17)+label(385,186,"the same.",soft,17);
  else if (phase==="wiped") svg += label(385,92,"The sensor was wrong",soft,17)+label(385,115,percent(s.error)+" of the time.",ink,18)
    + label(385,163,"The best rule for that",soft,17)+label(385,186,"earned "+signed(s.rule)+" kT.",ink,18);
  return svg+stroke("M15 232H495","var(--edge)",1.5)+notebook(s)
    + label(15,304,phase==="wiped" ? "Wiped" : "Notebook",soft,17,"start")
    + label(495,304,"Purse "+signed(net)+" kT",net<0 ? cold : hot,20,"end");
}

function chart(s,plot) {
  if (plot==="purse") {
    const {atoms,purse,paid,law} = s;
    // The error stays off the plot as long as it is hidden.
    const budget = law ? pageLength*law.information : 0;
    const values = [0,budget,purse-(paid ?? 0),...atoms.flatMap(a=>[a.purse,paid===null ? 0 : a.rule])];
    const low = Math.min(-2,Math.floor(Math.min(...values)/2)*2), high = Math.max(4,Math.ceil(Math.max(...values)/2)*2);
    const {grid,curve,dot,x,y} = axes({x:[0,pageLength+2],y:[low,high],xticks:[0,5,10,15,20],yticks:[low,0,high/2,high],
      xlabel:"Atoms on this page",ylabel:"Work / kT",title:"Your purse",value:signed(purse-(paid ?? 0))+" kT"});
    const steps = key=>atoms.flatMap((a,i)=>[[i+1,i ? atoms[i-1][key] : 0],[i+1,a[key]]]);
    return grid+stroke("M"+x(0)+" "+y(0)+"H489",soft,1.4)
      + (law ? curve([[0,0],[pageLength,budget]],cold,2.5,'stroke-dasharray="7 4"') : "")
      + (paid===null ? "" : curve([[0,0],...steps("rule")],soft,2))
      + curve([[0,0],...steps("purse")],hot,3)
      + (paid===null ? "" : curve([[pageLength,purse],[pageLength+1,purse],[pageLength+1,purse-paid],[pageLength+2,purse-paid]],cold,3))
      + dot(paid===null ? atoms.length : pageLength+2,purse-(paid ?? 0),hot,6);
  }
  const top = Math.max(1,Math.ceil(5*wipingCost({x:s.x,error:.5},1))/5);
  const {grid,curve,dot} = axes({x:[0,.5],y:[0,top],xticks:[0,.1,.2,.3,.4,.5],
    xlabel:"Chance of a wrong report",ylabel:"kT for each atom",title:"On average",value:"Gap "+s.x.toFixed(1)+" kT"});
  const points = samples(100,t=>feedback({x:s.x,error:t/2,act:"read"}));
  const cost = e=>wipingCost({x:s.x,error:e},1);
  return grid+curve(points.map(r=>[r.error,cost(r.error)]),soft,2.5)
    + curve(points.map(r=>[r.error,r.information]),cold,3,'stroke-dasharray="7 4"')
    + curve(points.map(r=>[r.error,r.work]),hot)
    + (s.law ? dot(s.error,cost(s.error),soft,5)+dot(s.error,s.law.information,cold,6)+dot(s.error,s.law.work,hot,5) : "");
}

function advice({phase,atoms,purse,paid,law}) {
  if (phase==="full") return "Your notebook holds one bit for each atom, and the demon needs a clean page. Landauer’s bound sets the least that wiping can cost: the entropy of the reports, times kT.";
  if (phase==="wiped") return purse>paid ? "You came out ahead, by luck. On average the wiping costs more than anyone can earn, so the second law is safe."
    : "Wiping cost more than you earned. On average it always does, even with a perfect sensor, and that is how the second law survives a demon.";
  if (!atoms.length) return "Guess from the report whether the atom is excited. The hotter it was prepared, the more often it is.";
  return law===null ? "How far do you trust this sensor? Every atom that you see is a clue." :
    law.swap ? "The odds favour a swap whenever the sensor says 1." : "This sensor is so poor that even a 1 is more likely wrong than right.";
}

export const feedbackLab = define({
  name:"feedback",tab:"Feedback",title:"Information and work",stats:true,static:true,
  line:"Play Maxwell’s demon. Bet on what each atom is doing, earn work, then pay to wipe your notebook.",
  tex:String.raw`\frac{W_{\rm out}}{k_{\rm B}T}=x(p-p_{\rm f})\leq I(X;Y)`,
  formula:"Work out / kT = x (p − final excitation) ≤ information from the readout",
  params:{
    x:range("Energy gap Δ / kT",[.1,3,.1],1),
    sensor:choice("The sensor’s error",[["known","Known"],["hidden","Hidden"]],"known"),
    error:range("Wrong reports",[0,.5,.01],.1,{text:percent,off:({sensor})=>sensor==="hidden"}),
  },
  presets:[["Perfect",{sensor:"known",error:0}],["Smudged",{sensor:"known",error:.2}],["Guess",{sensor:"hidden"}]],
  moves:({phase})=>choices[phase],
  plots:["purse","error"],plotLabels:["Purse","Error"],stageLabel:"Demon",
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({x,error,sensor},{random}) {
    const game = demon({x,error,hidden:sensor==="hidden"},random);
    return {t:0,advance(by){this.t+=by;},seek(t){this.t=t;},
      frame:()=>{ const s = game.state(); return {...s,act:game.act}; }};
  },
  pictures:{stage,chart},
  info(s,plot) {
    const {atoms,purse,paid,law,x,error,phase} = s, right = atoms.filter(a=>a.swapped ? a.excited : !a.excited).length;
    return {
      variables:[["x","Gap / kT",x.toFixed(1)],["p","Excited",percent(feedback({x}).p)],["e","Sensor error",error===null ? "?" : percent(error)],["W","Purse / kT",fmt(purse-(paid ?? 0))]],
      substitution:law ? "On average W / kT ≤ "+fmt(law.information,3)+" for each atom" : "On average W / kT ≤ I, whatever the sensor",
      rows:[["Right so far",right+" / "+atoms.length],["Your purse",signed(purse)+" kT"],
        ["Best on average",law ? signed(law.work*atoms.length)+" kT" : "Hidden"],["Wiping",paid===null ? phase==="full" ? "Due now" : "After "+pageLength+" atoms" : signed(-paid)+" kT"]],
      caption:"Each cell of the notebook keeps one report",
      legend:plot==="error" ? [["Work with the best rule",hot],["Information",cold],["Wiping",soft]]
        : [["Your purse",hot],["Limit set by information, on average",cold],...(paid===null ? [] : [["Best rule, same atoms",soft]])],
      note:advice(s),
      description:phase==="play" ? "Atom "+(atoms.length+1)+" of "+pageLength+". The sensor says "+(s.report ? "1, excited" : "0, ground state")+". "+(atoms.length ? "The last atom was "+(atoms.at(-1).excited ? "excited" : "in its ground state")+" and changed the purse by "+signed(atoms.at(-1).gain)+" kT. " : "")+"The purse holds "+signed(purse)+" kT."
        : phase==="full" ? "The page is full. The purse holds "+signed(purse)+" kT." : "Wiping cost "+fmt(paid)+" kT, which leaves "+signed(purse-paid)+" kT.",
    };
  },
  resultTitle:"This page",
  tryIt:"Play a page with a perfect sensor. Then press Guess: the error is hidden, and you have to find out from your wins and losses how far to trust it.",
  guide:`<h2>The demon’s trade</h2><p>Each atom has two levels, a gap Δ apart, and comes from a bath at temperature T. It is excited with probability p = 1/(1 + exp x), where x = Δ/(kT). Swapping the levels of an excited atom takes Δ out as work. Swapping one in its ground state puts Δ in. The sensor leaves the atom alone and is wrong equally often either way.</p>
    <h2>When to swap</h2><p>On a report of 1 the chance that the atom is excited is above a half only if the error is less than p. On a report of 0 it never is. So the best rule is to swap on every 1 from a good sensor, and never with a poor one. It earns Δ(p − e) for each atom on average.</p>
    <h2>The limit</h2><p>No rule earns more than kT times the information in the reports, measured in nats. This holds on average. A lucky page can beat it, which is why the dashed line isn’t a wall.</p>
    <h2>The bill</h2><p>The demon works in a cycle only if its notebook is clean again at the end. By Landauer’s principle, wiping it gives off at least kT times the entropy of the reports as heat, and that takes as much work. The lab charges exactly this least amount for a page of 20. The entropy of the reports is never less than the information in them, since a noisy report also carries its own noise. The demon therefore never gains on average.</p>`,
});
