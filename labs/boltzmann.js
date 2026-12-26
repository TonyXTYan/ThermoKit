import { define, range } from "./kit/define.js";
import { ink, soft, hot, cold, paper, label, stroke, samples, repeat } from "./space.js";
import { axes } from "./stat-axes.js";
import { boltzmann, drawLevel } from "../js/boltzmann.js";

const atoms = 42;
const levels = ["0","Δ","2Δ","3Δ","4Δ","5Δ"];
const fmt = n => n<.001 && n>0 ? n.toPrecision(2) : n.toFixed(3);
const pct = n => (100*n).toFixed(1)+"%";
const tick = t => Math.floor(t+1e-9);

function simulate(params,{random}) {
  const law = boltzmann(params);
  let totals = levels.map(()=>0);
  let batch, counts;
  function prepare() {
    counts = levels.map(()=>0);
    batch = Array.from({length:atoms},()=>{
      const i = drawLevel(law.prob,random);
      counts[i]++;
      totals[i]++;
      return i;
    });
  }
  prepare();
  return {
    t:0,
    save() {
      return {t:this.t,batch:[...batch],totals:[...totals]};
    },
    load(data) {
      if (!data) return false;
      const {t,batch:sample,totals:all} = data;
      if (!Number.isSafeInteger(t) || t<0 || !Number.isSafeInteger((t+1)*atoms)
          || !Array.isArray(sample) || sample.length!==atoms
          || !Array.isArray(all) || all.length!==levels.length) return false;
      const current = levels.map(()=>0);
      for (const i of sample) {
        if (!Number.isInteger(i) || i<0 || i>=levels.length) return false;
        current[i]++;
      }
      if (!all.every((n,i)=>Number.isSafeInteger(n) && n>=current[i])
          || all.reduce((a,b)=>a+b,0)!==(t+1)*atoms) return false;
      this.t = t;
      counts = current;
      batch = [...sample];
      totals = [...all];
      return true;
    },
    advance(by) {
      const end = this.t+by;
      for (let n=tick(this.t); n<tick(end); n++) prepare();
      this.t = end;
    },
    frame() {
      const draws = (tick(this.t)+1)*atoms;
      return {...law,batch,counts,draws,measured:totals.map(n=>n/draws)};
    },
  };
}

function stage({batch,counts,T,g}) {
  const y = i => 235-38*i;
  return label(12,21,"Energy",soft,18,"start")
    +label(255,21,atoms+" atoms",ink,20)
    +label(498,21,"Count",soft,18,"end")
    +repeat(6,i=>{
      const colour = i===0 ? cold : hot;
      return label(45,y(i)+6,levels[i],ink,19,"end")
        +stroke("M64 "+y(i)+"H441","var(--edge)",1.5)
        +label(484,y(i)+6,counts[i],colour,20)
        + (i===1 ? label(253,y(i)-14,"g₁ = "+g,soft,16) : "");
    })
    +batch.map((i,j)=>`<circle cx="${68+9*j}" cy="${y(i)}" r="4.6" fill="${i===0 ? cold : hot}" stroke="${paper}" stroke-width="1"/>`).join("")
    +stroke("M64 255H441V304H64Z",soft,1.5,"var(--trough)")
    +repeat(2,i=>repeat(3,k=>stroke("M"+(99+244*i+22*k)+" 296q-9 -7 0 -14t0 -14",hot,2)))
    +label(252,286,"Bath · "+T+" K",ink,20);
}

function population({prob,draws,measured}) {
  const {x,y,grid,dot} = axes({x:[-.5,5.5],y:[0,1],xticks:[0,1,2,3,4,5],
    xlabel:"Energy in units of Δ",ylabel:"Probability",title:"Level populations",value:draws+" samples"});
  return grid+repeat(6,i=>{
    const h = y(prob[i]), a = x(i-.33), b = x(i+.33);
    return stroke(`M${a} 258V${h}H${b}V258`,hot,2.2,hot,'fill-opacity=".22"')
      +dot(i,measured[i],cold,6);
  });
}

function capacity({T,gap,g,C}) {
  const {grid,curve,dot} = axes({x:[0,10],y:[0,2.25],xticks:[0,2,4,6,8,10],yticks:[0,.5,1,1.5,2],
    xlabel:"Gap / thermal energy   Δ / (k T)",ylabel:"C / k",title:"Heat capacity",value:"g₁ = "+g});
  return grid+curve(samples(250,f=>[10*f,f===0 ? 0 : boltzmann({T:1,gap:10*f,g}).C]))
    +curve([[gap/T,0],[gap/T,C]],soft,1.7,'stroke-dasharray="4 4"')+dot(gap/T,C,cold,6);
}

export const boltzmannLab = define({
  name:"boltzmann",tab:"Boltzmann",title:"Boltzmann distribution",stats:true,
  line:"Each dot is an atom in a heat bath. Raise the temperature or give the first excited level more states.",
  tex:String.raw`p_i=\frac{g_i e^{-E_i/(k_\mathrm{B}T)}}{Z},\qquad Z=\sum_j g_j e^{-E_j/(k_\mathrm{B}T)}`,
  formula:"pᵢ = gᵢ exp(−Eᵢ/(k T)) / Z, where Z is the sum of all level weights",
  params:{
    T:range("Bath temperature",[50,1000,10],400,{unit:"K"}),
    gap:range("Level spacing Δ / k",[100,500,10],250,{unit:"K"}),
    g:range("First excited states g₁",[1,9,1],3,{whole:true}),
  },
  presets:[["Cold",{T:80,gap:250,g:1}],["Hot",{T:1000,gap:250,g:1}],["Triplet",{T:400,gap:250,g:3}]],
  plots:["population","capacity"],plotLabels:["Population","Heat capacity"],stageLabel:"Levels",
  clock:{end:999,step:1,pace:()=>3,unit:"batches"},
  simulate,
  pictures:{stage,chart:(s,plot)=>plot==="capacity" ? capacity(s) : population(s)},
  info({T,gap,g,Z,mean,S,C,prob,measured,counts},plot) {
    return {
      variables:[["T","Bath",T+" K"],["Δ","Gap",(gap/T).toFixed(2)+" k T"],["Z","Sum",fmt(Z)],["⟨E⟩","Mean",fmt(mean)+" Δ"]],
      substitution:"p₁ / p₀ = "+g+" × exp(−"+gap+"/"+T+") ≈ "+fmt(prob[1]/prob[0]),
      rows:[["Ground level",pct(prob[0])],["First excited level",pct(prob[1])],["Sampled first level",pct(measured[1])],
        ["Entropy per atom",fmt(S)+" k"],["Heat capacity per atom",fmt(C)+" k"]],
      caption:"One column per atom · fresh draws",
      legend:plot==="capacity" ? [["Canonical",hot],["Current",cold]] : [["Exact",hot],["Running sample",cold]],
      note:"Every "+(g===1 ? "level has one state." : "level except the first excited level has one state.")+" "+
        (prob[1]>prob[0] ? "The first excited level wins in total even though each of its states is less likely than the ground state." :
          "The ground state is the most likely. Raise g₁ to favour the first excited level."),
      description:"Six levels from the ground up hold "+counts.join(", ")+" atoms in this batch. The bath is at "+T+" K.",
    };
  },
  resultTitle:"Canonical ensemble",
  tryIt:"Choose Hot, then increase g₁. When does the first excited level overtake the ground level? Check the ratio under the plot.",
  guide:`<h2>Which level wins?</h2><p>Each atom has six equally spaced energy levels from zero to 5Δ. The spacing is given in kelvin after division by the Boltzmann constant k. The first excited level has g₁ distinct states of equal energy. All other levels have one state each. Each state has weight exp(−E/(k T)). Sum these weights over all states to get the partition function Z.</p>
    <h2>Taking a sample</h2><p>Each batch is an independent preparation of 42 non-interacting atoms in canonical equilibrium. The dots on the plot pool every batch, including the initial one. Playback counts new batches. It does not model transition rates.</p>
    <h2>Energy fluctuations</h2><p>Per atom, S / k = ln Z + ⟨E⟩/(k T) and C / k = Var(E)/(k T)². Towards the left of the heat capacity plot the bath is hot compared with the spacing. The finite set of levels eventually saturates. At the right nearly every atom is in its ground state.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 6, for the canonical ensemble.</p>`,
});
