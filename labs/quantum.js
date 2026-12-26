import { define, range } from "./kit/define.js";
import { ink, soft, hot, cold, stroke, label, samples, repeat } from "./space.js";
import { axes } from "./stat-axes.js";
import { quantum, drawOccupations, occupancyProb } from "../js/quantum.js";

const laws = [
  ["be","Bose–Einstein","Bosons",hot],
  ["mb","Maxwell–Boltzmann","Classical",ink],
  ["fd","Fermi–Dirac","Fermions",cold],
];
const copies = 12;
const mean = n=>n.toFixed(3);
const tick = t=>Math.floor(t+1e-9);
const pack = ({be,mb,fd}) => [be,mb,fd];
const unpack = ([be,mb,fd]) => ({be,mb,fd});

function simulate({offset,T},{random}) {
  const law = quantum({x:offset/T});
  let totals = {be:0,mb:0,fd:0};
  let trials;
  function prepare() {
    trials = Array.from({length:copies},()=>{
      const ns = drawOccupations(law,random);
      for (const [key] of laws) totals[key] += ns[key];
      return ns;
    });
  }
  prepare();
  return {
    t:0,
    save() {
      return {t:this.t,trials:trials.map(pack),totals:pack(totals)};
    },
    load(data) {
      if (!data) return false;
      const {t,trials:rows,totals:all} = data;
      const triple = row => Array.isArray(row) && row.length===3
        && row.every(n=>Number.isSafeInteger(n) && n>=0);
      if (!Number.isSafeInteger(t) || t<0 || !Number.isSafeInteger((t+1)*copies)
          || !Array.isArray(rows) || rows.length!==copies || !rows.every(triple)
          || !triple(all)) return false;
      // For the inverse geometric CDF the smallest possible 1 − u is 2⁻⁵³.
      // The Poisson law has no upper cut-off. A fermion count is zero or one.
      const limits = [Math.floor(-Math.log(Number.EPSILON/2)/law.x),Number.MAX_SAFE_INTEGER,1];
      for (const [i,max] of limits.entries()) {
        if (rows.some(row=>row[i]>max)) return false;
        const prior = all[i]-rows.reduce((sum,row)=>sum+row[i],0);
        if (prior<0 || prior>t*copies*max) return false;
      }
      this.t = t;
      trials = rows.map(unpack);
      totals = unpack(all);
      return true;
    },
    advance(by) {
      const end = this.t+by;
      for (let i=tick(this.t); i<tick(end); i++) prepare();
      this.t = end;
    },
    frame() {
      const draws = (tick(this.t)+1)*copies;
      const observed = Object.fromEntries(laws.map(([key])=>[key,totals[key]/draws]));
      return {...law,T,offset,trials,observed,draws};
    },
  };
}

function cell(n,x,y,colour) {
  const side = Math.ceil(Math.sqrt(n));
  const gap = side===2 ? 12 : 8.5;
  return `<rect x="${x-17}" y="${y-19}" width="34" height="38" rx="5" stroke="${n ? colour : "var(--edge)"}" stroke-width="1.6" fill="${colour}" fill-opacity="${n ? .09 : 0}"/>`
    + (n>9 ? label(x,y+6,n,colour,Math.min(18,42/String(n).length)) : repeat(n,i=>{
      const row = Math.floor(i/side);
      const dx = i%side - (Math.min(side,n-row*side)-1)/2;
      const dy = row - (Math.ceil(n/side)-1)/2;
      return `<circle cx="${x+gap*dx}" cy="${y+gap*dy}" r="${side===1 ? 5.7 : side===2 ? 4.5 : 3.6}" fill="${colour}"/>`;
    }));
}

function stage({trials,observed,draws}) {
  return label(12,21,"One orbital · 12 trials",soft,18,"start")
    +label(498,21,"Mean of "+draws,soft,18,"end")
    +laws.map(([key,name,,colour],i)=>{
      const y = 54+91*i;
      return label(12,y,name,colour,21,"start")+label(498,y,mean(observed[key]),colour,21,"end")
        +trials.map((ns,j)=>cell(ns[key],29+41*j,y+35,colour)).join("");
    }).join("");
}

function means(s) {
  const {grid,curve,dot} = axes({x:[.1,5],y:[-2.5,1],xticks:[1,2,3,4,5],yticks:[-2,-1,0,1],
    xlabel:"Reduced energy   x = (E − μ) / (k T)",ylabel:"log₁₀ ⟨n⟩",title:"Mean occupation",value:"x = "+s.x.toFixed(2)});
  return grid+curve([[s.x,-2.5],[s.x,1]],soft,1.7,'stroke-dasharray="4 4"')
    +laws.map(([key,,,colour],i)=>curve(samples(240,t=>{
      const x = .1+4.9*t;
      return [x,Math.log10(quantum({x})[key])];
    }),colour,2.7,['','stroke-dasharray="7 5"','stroke-dasharray="3 4"'][i])).join("")
    +laws.map(([key,,,colour],i)=>dot(s.x,Math.log10(s[key]),colour,8-2.3*i)).join("");
}

function counts(s) {
  const {x,y,grid} = axes({x:[-.5,5.5],y:[0,1],xticks:[0,1,2,3,4],
    xlabel:"Particles in one orbital",ylabel:"Probability",title:"Exact count law",value:"x = "+s.x.toFixed(2)});
  return grid+label(x(5),279,"≥5",soft,16)
    +laws.map(([key,,,colour],i)=>{
      let tail = 1;
      return repeat(6,n=>{
        const p = n===5 ? Math.max(0,tail) : occupancyProb(s,n)[key];
        tail -= p;
        if (p<1e-13) return "";
        const a = x(n)+(i-1)*17;
        return stroke(`M${a-7} 258V${y(p)}H${a+7}V258`,colour,1.6,colour,'fill-opacity=".6"');
      });
    }).join("");
}

export const quantumLab = define({
  name:"quantum",tab:"Quantum",title:"Quantum statistics",stats:true,
  line:"How many particles share one orbital? Compare three gases at the same temperature and energy above the chemical potential.",
  tex:String.raw`\langle n\rangle=\frac{1}{e^x+s},\qquad x=\frac{E-\mu}{k_\mathrm{B}T}`,
  formula:"Mean occupation = 1/(exp(x) + s), with x = (E − μ)/(k T)",
  params:{
    offset:range("Energy offset (E − μ) / k",[60,300,5],240,{unit:"K"}),
    T:range("Temperature",[60,600,5],300,{unit:"K"}),
  },
  presets:[["Crowded",{offset:60,T:600}],["x = 1",{offset:240,T:240}],["Dilute",{offset:300,T:60}]],
  plots:["means","counts"],plotLabels:["Means","Counts"],stageLabel:"Trials",
  clock:{end:1999,step:1,pace:()=>2,unit:"batches"},
  simulate,
  pictures:{stage,chart:(s,plot)=>plot==="counts" ? counts(s) : means(s)},
  info(s) {
    const p2 = key=>(100*(1-occupancyProb(s,0)[key]-occupancyProb(s,1)[key])).toPrecision(3)+"%";
    return {
      variables:[["x","Offset",s.x.toFixed(2)],["BE","Bosons",mean(s.be)],["MB","Classical",mean(s.mb)],["FD","Fermions",mean(s.fd)]],
      substitution:"x = "+s.offset+" K / "+s.T+" K ≈ "+s.x.toFixed(3),
      rows:[["Bose–Einstein · s = −1",p2("be")],["Maxwell–Boltzmann · s = 0",p2("mb")],
        ["Fermi–Dirac · s = +1","0%"]],
      caption:"One box per trial · dots count particles",
      legend:laws.map(([,,key,colour])=>[key,colour]),
      note:"Each percentage is the chance of two or more particles in one orbital. "+(s.x>=3 ?
        "In the dilute limit all three means approach exp(−x)." :
        "Bosons can share an orbital. Only one fermion can occupy a state with specified spin."),
      description:"Twelve fresh trials for each gas. Running means for bosons, classical particles and fermions are "+
        laws.map(([key])=>mean(s.observed[key])).join(", ")+".",
    };
  },
  resultTitle:"Probability of n ≥ 2",
  tryIt:"Choose Crowded and open Counts. Look at the probability of five or more particles in a single orbital. Then choose Dilute.",
  guide:`<h2>A single quantum state</h2><p>Each box is an independent trial of the same orbital, including its spin. The means below the equation are exact. Trial averages fluctuate around them. A numeral replaces the dots above nine particles. The orbitals exchange energy and particles with a reservoir. E is the orbital energy, μ the chemical potential and k the Boltzmann constant.</p>
    <h2>Three statistics</h2><p>At fixed x, take s = −1 for bosons, 0 for the classical gas and +1 for fermions. With z = exp(−x), the boson count is geometric with P(n) = (1 − z)zⁿ. The classical count is Poisson with mean z. The fermion count is Bernoulli with probability z/(1 + z) of one.</p>
    <h2>Where they agree</h2><p>The means plot shows the base-ten logarithm. High above μ all three occupations approach zero together. The classical law is an approximation for dilute gases. The comparison uses ideal gases at a common positive x. It does not fix their densities or include a Bose condensate. Each new batch adds twelve trials to the initial twelve.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 7.</p>`,
});
