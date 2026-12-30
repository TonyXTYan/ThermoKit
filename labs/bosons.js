import { define, range } from "./kit/define.js";
import { ink, soft, hot, cold, stroke, label, repeat } from "./space.js";
import { axes } from "./stat-axes.js";
import { bosons } from "../js/bosons.js";

const fmt = v=>v.toFixed(3);

// Occupations are generated in ascending order of the ground count.
function stage({N,q,examples}) {
  const first = examples[0], last = examples.at(-1);
  const pair = examples.length>1;
  const title = pair ? "Examples at E = "+q+"Δ" : "Only one arrangement";
  return label(15,24,title,ink,20,"start")+label(495,24,N+" bosons",soft,18,"end")
    + repeat(5,i=>label(34,221-40*i,i ? i+"Δ" : "0",soft,17))
    + (pair ? [first,last] : [first]).map((ns,j)=>{
      const x = pair ? 162+225*j : 273;
      return ns.map((n,i)=>{
        const y = 218-40*i;
        return stroke("M"+(x-97)+" "+y+"h194",i ? soft : cold,2)
          + repeat(n,k=>'<circle cx="'+(x+15*(k-(n-1)/2))+'" cy="'+(y-10)+'" r="6.3" fill="'+(i ? ink : cold)+'"/>');
      }).join("")+label(x,248,ns[0]+" in ground state",cold,17);
    }).join("")+label(255,294,examples.length+" state"+(pair ? "s" : "")+" at E = "+q+"Δ",ink,20);
}

function chart({N,q,energy,canonical,fixed},plot) {
  const shells = plot==="energy";
  const end = shells ? N*4 : N;
  const step = shells ? N : Math.ceil(N/8);
  const {x,y,grid} = axes({x:[-.5,end+.5],y:[0,1],
    xticks:Array.from({length:Math.floor(end/step)+1},(_,i)=>i*step),
    xlabel:shells ? "Total energy E / Δ" : "Ground-state population",
    ylabel:"Probability",title:shells ? "Energy shells" : "Ground state",value:"Fixed E = "+q+"Δ"});
  const width = 410/(end+1)*.38;
  const bar = (centre,w,p,c)=>stroke("M"+(centre-w/2)+" 258V"+y(p)+"h"+w+"V258",c,1,c,'fill-opacity=".7"');
  if (shells) return grid+energy.prob.map((p,i)=>bar(x(i),width*1.8,p,hot)).join("")
    + stroke("M"+x(q)+" 40V258",cold,3,'none','stroke-dasharray="6 4"');
  return grid+canonical.prob.map((p,i)=>bar(x(i)-width*.55,width,p,hot)+bar(x(i)+width*.55,width,fixed.prob[i],cold)).join("");
}

export const bosonsLab = define({
  name:"bosons",tab:"Bosons",title:"Bose fluctuations",stats:true,static:true,
  line:"Count ground-state particles at fixed temperature and at fixed energy.",
  tex:String.raw`P(n_0=n\mid E)=\frac{\Omega(E,n)}{\Omega(E)}`,
  formula:"Probability of n in the ground state at energy E = Ω(E,n) / Ω(E)",
  params:{
    N:range("Number of bosons",[1,12,1],6,{whole:true}),
    theta:range("Temperature kT / Δ",[.2,8,.1],2),
    q:range("Energy shell E / Δ",[0,48,1],4,{whole:true,limits:({N})=>[0,4*N]}),
  },
  presets:[["Two ways",{N:2,theta:1,q:2}],["Six bosons",{N:6,theta:2,q:4}],["Ground",{N:8,theta:.5,q:0}]],
  plots:["counts","energy"],plotLabels:["Counts","Energy"],stageLabel:"Levels",
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate(params) {
    const s = bosons(params);
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  pictures:{stage,chart},
  info(s,plot) {
    const {canonical:c,fixed:f,energy,examples,within,between,q} = s;
    return {
      variables:[["N","Bosons",s.N],["Ω","Shell states",examples.length],["⟨E⟩","At fixed T",fmt(energy.mean)+" Δ"],["E","Chosen",q+" Δ"]],
      substitution:"Var at T ≈ "+fmt(within)+" + "+fmt(between)+" ≈ "+fmt(c.variance),
      rows:[["Mean at fixed T",fmt(c.mean)],["Mean at fixed E",fmt(f.mean)],["Variance at fixed T",fmt(c.variance)],["Variance at fixed E",fmt(f.variance)]],
      caption:"Five orbitals · one dot per boson",
      legend:[["Fixed T",hot],[plot==="energy" ? "Chosen shell" : "Fixed E",cold]],
      note:"The variance at fixed temperature is the mean variance within energy shells plus the variance of their means. The chosen shell can lie above or below that average.",
      description:examples.length+" arrangements have energy "+q+" Δ. Their ground counts range from "+examples[0][0]+" to "+examples.at(-1)[0]+".",
    };
  },
  resultTitle:"Ground-state population",
  tryIt:"Choose Two ways. Change the temperature. Which bars in Counts stay fixed? In Energy, find the chance of selecting the same shell from a thermal gas.",
  guide:`<h2>Five orbitals</h2><p>The gas consists of identical non-interacting bosons. Each orbital is a single state with energy 0, Δ, 2Δ, 3Δ or 4Δ. A list of occupation numbers counts once. The two examples show the smallest and largest ground populations in the chosen shell. The chart counts every arrangement, including those omitted from the picture.</p>
    <h2>Two ensembles</h2><p>Both ensembles fix the particle number. In thermal equilibrium with a bath each arrangement has weight exp(−E/kT). At fixed energy E the weight is identical for every arrangement. Count those with ground population n and divide by the total number in the shell. Temperature drops out.</p>
    <h2>Fluctuations</h2><p>Mixing shells adds a contribution from the spread of their mean ground populations. The two terms below the equation are weighted by the thermal probabilities of all shells. The selected energy need not match the thermal mean. These five orbitals form a finite model with no thermodynamic phase transition.</p>`,
});
