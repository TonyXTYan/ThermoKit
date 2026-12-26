import { define, range, choice } from "./kit/define.js";
import { exchange, largeSolid, multiplicity } from "../js/entropy.js";
import { axes } from "./stat-axes.js";
import { ink, soft, hot, cold, paper, label, stroke, round } from "./space.js";

function circle(x,y,r,fill,colour,width=2,opacity=1) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" stroke="${colour}" stroke-width="${width}" fill-opacity="${opacity}"/>`;
}

const temp = s => s.temperature.toFixed(2);
function stage({n,a,b,sites,splits,last,t,params}) {
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n/cols);
  const gap = Math.min(60,182/cols);
  const marks = [];
  const cells = sites.map((lattice,side)=>{
    const x = side ? 402:108, colour = side ? cold:hot, q = side ? b:a;
    let body = "";
    for (let i=0;i<n;i++) {
      const row = Math.floor(i/cols), length = Math.min(cols,n-row*cols);
      const u = x+(i%cols-(length-1)/2)*gap, v = 136+(row-(rows-1)/2)*gap;
      const count = lattice[i];
      if (last && i===last.indices[side]) {
        marks[side] = [u,v];
        body += circle(u,v,gap*.48,"none",ink,2);
      }
      const r = gap*.36;
      body += count ? circle(u,v,r,colour,colour,1.5,Math.min(.8,.14+count*.12))
        +label(u,v+Math.min(7,gap*.19),count,ink,Math.min(22,gap*(count>9?.52:.62)))
        : circle(u,v,r*.72,paper,"var(--edge)",1.5);
    }
    return label(x,24,(side ? "B":"A")+" · "+q+(q===1 ? " quantum":" quanta"),colour,22)
      +`<rect x="${x-99}" y="37" width="198" height="198" rx="7" stroke="${colour}" stroke-width="1.7" fill="${colour}" fill-opacity=".035"/>`
      +body+label(x,264,"S/kB = "+Math.log(Number(multiplicity(n,q))).toFixed(2),ink,21)
      +label(x,295,"kBT/ε = "+temp(splits[q]),soft,20);
  });
  let bridge = label(255,142,"Start",soft,18);
  if (last) {
    const {donor} = last, colour = donor ? cold:hot;
    bridge = label(255,109,"Last",soft,18)
      +stroke(donor ? "M284 136H226l9 -8m-9 8 9 8" : "M226 136H284l-9 -8m9 8 -9 8",colour,3)
      +label(255,175,"1 ε",ink,19);
    const f = (t-last.step)*1.5;
    if (params?.speed==="slow" && f>=0 && f<1) {
      const pos = k => (1-f)*marks[donor][k]+f*marks[1-donor][k];
      bridge += circle(pos(0),pos(1),7,colour,paper,2);
    }
  }
  return cells.join("")+bridge;
}

const scale = (q,total) => 100*q/total;

function probability({a,n,total,splits,counts,steps}) {
  // The calibration stays fixed as observations arrive. Arrows mark early
  // bars above the displayed range, whose height would hide the exact curve.
  const top = 5*Math.ceil(30*splits[n].probability);
  const {x,y,grid,curve,dot} = axes({x:[0,100], y:[0,top], xlabel:"Share of energy in A (%)",
    ylabel:"Probability (%)",title:"A · "+a+" of "+total+" quanta",value:steps+" attempts"});
  let bars = "";
  const width = 410/total*.78;
  for (let i=0;i<=total;i++) {
    if (!counts[i]) continue;
    const h = counts[i]/steps*100, u = x(scale(i,total));
    const edge = i===0 || i===total, v = y(Math.min(top,h));
    bars += stroke("M"+(u+(edge ? (i ? -1:1)*width/4:0))+" 258V"+v,cold,edge ? width/2 : width,"none",'opacity=".65"');
    if (h>top) bars += stroke("M"+(u-5)+" 40l5 -7 5 7Z",cold,1,cold);
  }
  const exact = splits.map((s,i)=>[scale(i,total),100*s.probability]);
  return grid+bars+curve(exact,hot,2.7)
    +(n<=16 ? exact.map(p=>dot(...p,hot,3.2)).join(""):"")+dot(...exact[a],ink,6);
}

function entropyPlot({a,n,total,splits}) {
  const {grid,curve,dot} = axes({x:[0,100],y:[0,1.5],xlabel:"Share of energy in A (%)",
    ylabel:"S / (2N kB)",yticks:[0,.3,.6,.9,1.2,1.5],title:"Entropy per oscillator",value:"N = "+n+" per solid"});
  const exact = splits.map((s,i)=>[scale(i,total),s.entropy/(2*n)]);
  const limit = Array.from({length:201},(_,i)=>[i/2,(largeSolid(i/100)+largeSolid(2-i/100))/2]);
  return grid+curve(limit,cold,2.7,'stroke-dasharray="7 5"')+curve(exact,hot)+dot(...exact[a],ink,6);
}

// Keep small numbers as integers, including the 1+1 and 2+0 examples.
function scientific(value,places) {
  const [mantissa,exponent] = Number(value).toExponential(places).split("e");
  const digits = String(+exponent).replace(/[-0-9]/g,d=>d==="-" ? "⁻":"⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]);
  return mantissa+" × 10"+digits;
}

function compact(value) {
  return value<10000000n ? String(value):scientific(value,3);
}

export const entropy = define({
  name:"entropy",tab:"Entropy",title:"Entropy and microstates",stats:true,
  line:"Each circle is an oscillator. Its number counts energy quanta. How often does more energy move into the hotter solid?",
  params:{
    n:range("Oscillators per solid",[2,64,1],16,{whole:true}),
    share:range("Initial share in A",[0,100,1],85,{unit:"%",whole:true}),
    speed:choice("Sampling rate",[["slow","Slow"],["steady","Steady"],["fast","Fast"]],"steady",{look:true}),
  },
  clock:{end:60000,step:1,pace:p=>({slow:2,steady:100,fast:3000})[p.speed],unit:"attempts"},
  simulate:exchange,
  plots:["probability","entropy"],plotLabels:["Splits","Entropy"],stageLabel:"Solids",
  pictures:{stage,chart:(f,key)=>key==="entropy" ? entropyPlot(f):probability(f)},
  resultTitle:"Counting states",
  info({n,total,a,b,splits,counts,steps,last},plot) {
    const oa = multiplicity(n,a), ob = multiplicity(n,b);
    const s = splits[a], likelihood = (100*s.probability);
    const prior = last ? a+(last.donor ? -1:1):a;
    const caption = last ? "Last · "+(last.donor ? "B → A":"A → B")+
      (s.entropy>splits[prior].entropy ? " · Entropy rose":" · Entropy fell") : "One quantum per successful move";
    return {
      variables:[["N","Each solid",String(n)],["qA","In A",String(a)],["qB","In B",String(b)],["S","Combined",s.entropy.toFixed(2)+" kB"]],
      substitution:"S/kB = ln("+compact(oa*ob)+") ≈ "+s.entropy.toFixed(3),
      rows:[["Microstates in A",compact(oa)],["Microstates in B",compact(ob)],["Joint microstates",compact(oa*ob)],
        ["Exact chance of this split",(likelihood<.01 ? scientific(likelihood,2):likelihood.toFixed(2))+"%"],
        ["Observed frequency",steps ? (100*counts[a]/steps).toFixed(2)+"%":"No samples"],
        ["Most likely split",n+" + "+n]],
      legend:plot==="entropy" ? [["Exact",hot],["Large N",cold]] : [["Exact",hot],["Sample",cold]],
      caption,description:`Solids A and B each have ${n} oscillators and hold ${a} and ${b} quanta respectively. ${caption}.`,
      note:plot==="entropy" ? "A dot marks the current split. At fixed energy per oscillator, the exact entropy per oscillator approaches the dashed curve as N grows."
        : "A dot marks the current split. Blue bars count all attempts, including ones with an empty donor. A triangle marks a bar above the scale.",
    };
  },
  presets:[["Tiny",{n:3,share:100,speed:"slow"}],["Balanced",{n:16,share:50,speed:"steady"}],["Large",{n:64,share:85,speed:"fast"}]],
  tryIt:"Start with Tiny and watch entropy fall on some moves. Then choose Large and compare how far the energy share strays from 50%.",
  guide:`<h2>Which split wins?</h2><p>Each Einstein solid has N distinguishable oscillators of the same frequency. The isolated pair shares 2N identical energy quanta of size ε. The starting percentage is rounded to a whole quantum. Zero-point energies are constant and omitted.</p>
    <h3>Counting and sampling</h3><p>Placing N − 1 dividers among q quanta gives Ω(N,q) = (q + N − 1)! / [q! (N − 1)!]. The two counts multiply at a given split. Divide their product by Ω(2N,2N) for its exact microcanonical probability. The lines join discrete points.</p>
    <p>Each attempt chooses a direction and a random site on each side. Transfer one quantum if the donor has any. The two rings mark the last successful pair. Every move has an equally likely reverse. This Monte Carlo clock counts attempts, not seconds. Samples are correlated and include the initial relaxation.</p>
    <h3>Temperature and entropy</h3><p>In the graph S is the Boltzmann entropy of the current split. It can fall during a fluctuation. For discrete levels the displayed temperature uses the forward difference ε/T = S(q + 1) − S(q) for each solid. This convention gives a positive estimate even at zero quanta.</p>
    <p>At fixed u = q/N, Stirling’s approximation gives S/(NkB) → (1 + u) ln(1 + u) − u ln u. The dashed curve averages that expression over A and B.</p><p>Reference · D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 2.</p>`,
  tex:String.raw`S=k_{\rm B}\ln(\Omega_A\Omega_B),\quad\Omega_i=\binom{q_i+N-1}{q_i}`,
  formula:"S = kB ln(ΩA ΩB), with Ωi = (qi + N − 1) choose qi",
});
