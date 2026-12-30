import { define, range, choice } from "./kit/define.js";
import { ink, soft, hot, cold, stroke, label, round } from "./space.js";
import { axes, timeAxis } from "./stat-axes.js";
import { crowd, floors } from "../js/crowd.js";

const percent = p=>p>=.0995 ? (100*p).toFixed(0)+"%" : p>=.00095 ? (100*p).toFixed(1)+"%" : p>=5e-5 ? (100*p).toFixed(2)+"%" : "under 0.01%";
const ground = 262, storey = 45;
const other = s=>s.other==="sealed" ? "Sealed" : "Strangers";

// Where everybody stands: in a row on each floor, in the order of their numbers.
function places(at,middle) {
  const rows = Array.from({length:floors},()=>[]);
  at.forEach((j,who)=>rows[j].push(who));
  const out = [];
  rows.forEach((row,j)=>row.forEach((who,k)=>{
    out[who] = {x:middle+Math.min(19,212/row.length)*(k-(row.length-1)/2),y:ground-storey*j-10,j};
  }));
  return out;
}
function building(s,at,was,middle,named) {
  const {part,N} = s, now = places(at,middle), before = places(was,middle);
  const ease = part*part*(3-2*part);
  const lines = Array.from({length:floors},(_,j)=>stroke("M"+(middle-112)+" "+(ground-storey*j)+"h224",j ? "var(--edge)" : ink,j ? 1.6 : 3)).join("");
  return lines+now.map((to,who)=>{
    const from = before[who], hop = to.j===from.j ? 0 : 14*Math.sin(Math.PI*part);
    const x = round(from.x+(to.x-from.x)*ease), y = round(from.y+(to.y-from.y)*ease-hop);
    const size = N>14 ? 7 : 8.2;
    // A stranger has a name. A boson has none, and every one looks the same.
    return named ? '<rect x="'+round(x-size)+'" y="'+round(y-size)+'" width="'+2*size+'" height="'+2*size+'" rx="'+(who%3 ? who%3===1 ? 1 : 4 : size)+'" fill="'+hot+'" fill-opacity="'+(.62+.38*((who*5)%7)/6)+'"/>'
      + label(x,round(y+4.6),String.fromCharCode(65+who),"var(--paper)",13)
      : '<g transform="translate('+x+" "+y+')"><circle r="'+size+'" fill="'+cold+'"/><circle cx="-2.9" cy="-1.4" r="1.6" fill="var(--paper)"/><circle cx="2.9" cy="-1.4" r="1.6" fill="var(--paper)"/>'
        +(to.j ? "" : stroke("M-3 2.6Q0 5.6 3 2.6","var(--paper)",1.3))+"</g>";
  }).join("");
}

function stage(s) {
  const sealed = s.other==="sealed";
  return label(126,24,"Bosons",cold,20)+label(384,24,sealed ? "Bosons, sealed at "+s.q+"Δ" : "Strangers",sealed ? ink : hot,20)
    + Array.from({length:floors},(_,j)=>label(255,ground-storey*j-6,j ? (j>1 ? j : "")+"Δ" : "0",soft,16)).join("")
    + building(s,s.a,s.wasA,126,false)+building(s,s.b,s.wasB,384,!sealed)
    + label(126,297,s.homeA===s.N ? "All "+s.N+" home" : s.homeA+" of "+s.N+" home",s.homeA===s.N ? cold : ink,20)
    + label(384,297,s.homeB===s.N ? "All "+s.N+" home" : s.homeB+" of "+s.N+" home",s.homeB===s.N ? hot : ink,20);
}

function chart(s,plot) {
  const {N,q,law,history,time} = s, sealed = s.other==="sealed", theirs = sealed ? law.fixed.prob : s.strangers.prob;
  if (plot==="home") {
    const end = 60, bounds = s.window ?? [Math.max(0,time-end),Math.max(end,time)], start = time-(history.length-1)/10;
    const {grid,curve,dot} = axes({...timeAxis(bounds,"Time (s)"),y:[0,N],yticks:[0,N/2,N],ylabel:"On the ground floor",title:"Who is home",value:"kT = "+s.theta.toFixed(1)+" Δ"});
    const seen = history.map((h,i)=>[start+i/10,h]).filter(([t])=>t>=bounds[0]-1e-9);
    // Steps, since a count jumps.
    const line = key=>seen.flatMap(([t,h],i)=>i && seen[i-1][1][key]!==h[key] ? [[t,seen[i-1][1][key]],[t,h[key]]] : i && i<seen.length-1 ? [] : [[t,h[key]]]);
    return grid+curve(line("b"),hot,2)+curve(line("a"),cold,2.6)+dot(time,s.homeB,hot)+dot(time,s.homeA,cold);
  }
  const shells = plot==="energy", end = shells ? 4*N : N, step = shells ? N : Math.ceil(N/8);
  const highest = Math.max(...(shells ? law.energy.prob : [...law.canonical.prob,...theirs]));
  const top = [.1,.2,.4,.6,.8,1].find(v=>v>=highest*1.08) ?? 1;
  const {x,y,grid} = axes({x:[-.5,end+.5],y:[0,top],
    xticks:Array.from({length:Math.floor(end/step)+1},(_,i)=>i*step),
    xlabel:shells ? "Total energy E / Δ" : "Number on the ground floor",
    ylabel:"Chance",title:shells ? "Energy of the open crowd" : "How often",value:"kT = "+s.theta.toFixed(1)+" Δ"});
  const width = 410/(end+1)*.38;
  const bar = (centre,w,p,c)=>stroke("M"+(centre-w/2)+" 258V"+y(p)+"h"+w+"V258",c,1,c,'fill-opacity=".55"');
  if (shells) return grid+law.energy.prob.map((p,i)=>bar(x(i),width*1.8,p,cold)).join("")
    + (sealed ? stroke("M"+x(q)+" 40V258",hot,3,'none','stroke-dasharray="6 4"') : "");
  const seen = (count,i,shift,colour)=>s.counted ? '<circle cx="'+round(x(i)+shift)+'" cy="'+y(Math.min(top,count[i]/s.counted))+'" r="4.2" fill="'+colour+'" stroke="var(--paper)" stroke-width="1.5"/>' : "";
  return grid+law.canonical.prob.map((p,i)=>bar(x(i)-width*.55,width,p,cold)+bar(x(i)+width*.55,width,theirs[i],hot)
    +seen(s.countA,i,-width*.55,cold)+seen(s.countB,i,width*.55,hot)).join("");
}

export const bosonsLab = define({
  name:"bosons",tab:"Bosons",title:"Bose fluctuations",stats:true,
  line:"Shake two buildings and see who gets home first: bosons, who follow the crowd, or strangers, who don’t.",
  tex:String.raw`{\rm rate}(i\to j)\propto n_i\,(1+n_j)\,{\rm min}(1,e^{(E_i-E_j)/k_{\rm B}T})`,
  formula:"Rate from floor i to floor j ∝ number on i × (1 + number on j) × min(1, exp((Eᵢ − Eⱼ) / kT))",
  params:{
    theta:range("Temperature kT / Δ",[.2,8,.1],1),
    N:range("People in each building",[2,16,1],12,{whole:true}),
    other:choice("Next door",[["strangers","Strangers"],["sealed","Sealed bosons"]],"strangers"),
    q:range("Energy sealed in, E / Δ",[0,64,1],12,{whole:true,limits:({N})=>[0,4*N],when:({other})=>other==="sealed"}),
  },
  presets:[["Cold",{theta:.5}],["Warm",{theta:1}],["Hot",{theta:3}]],
  moves:()=>[["shake","Shake"]],
  plots:["home","counts","energy"],plotLabels:["Home","How often","Energy"],stageLabel:"Buildings",
  clock:{end:60,step:.1,pace:()=>1,unit:"s",smooth:true},
  simulate:crowd,
  pictures:{stage,chart},
  info(s,plot) {
    const {N,law,counted,countA,countB,strangers:alone} = s, sealed = s.other==="sealed", name = other(s);
    const theirs = sealed ? law.fixed : alone, seen = count=>counted ? percent(count[N]/counted) : "Settling";
    return {
      variables:[["N","People",String(N)],["kT","In units of Δ",s.theta.toFixed(1)],["n₀","Bosons home",String(s.homeA)],["n₀","Next door",String(s.homeB)]],
      substitution:"Mean number home ≈ "+law.canonical.mean.toFixed(1)+" bosons, "+theirs.mean.toFixed(1)+" next door",
      rows:[["Bosons all home, in theory",percent(law.canonical.prob[N])],["Seen so far",seen(countA)],
        [name+" all home, in theory",theirs.prob[N] ? percent(theirs.prob[N]) : "Never"],["Seen so far",seen(countB)]],
      caption:sealed ? "Left · open to the bath     Right · fixed energy" : "Same floors, same temperature",
      legend:plot==="energy" ? [["Chance of each energy",cold],...(sealed ? [["Energy next door",hot]] : [])] : plot==="counts" ? [["Bosons",cold],[name,hot],["Dots · seen so far",soft]] : [["Bosons",cold],[name,hot]],
      note:sealed ? "The sealed crowd can only trade energy within itself. Every arrangement of its energy is equally likely, so the temperature outside makes no difference to it."
        : "Everybody hops at the same basic rate. A boson is drawn to a floor by the number already there, plus one, so a crowd on the ground floor pulls in the rest.",
      description:s.homeA+" of "+N+" bosons are on the ground floor, and "+s.homeB+" of "+N+" "+(sealed ? "in the sealed building" : "strangers")+", at kT = "+s.theta.toFixed(1)+" Δ.",
    };
  },
  resultTitle:"Everybody home",
  tryIt:"Press Shake. Who gets home first? Then warm the bosons until they are all home less than a tenth of the time, and see how few strangers are left downstairs.",
  guide:`<h2>Two buildings</h2><p>Each floor is one quantum state, with energy 0, Δ, 2Δ, 3Δ or 4Δ. People try to hop to another floor at random. A hop down always goes ahead, and a hop up only with chance exp(−energy/kT). Strangers have names and ignore one another. Bosons are identical, and the rate of a hop to a floor grows as one plus the number already there. Shake sends everybody to the top.</p>
    <h2>Why one plus the crowd</h2><p>Swapping two identical bosons gives the same state, so an arrangement is fixed by the number on each floor and counts once. For hops in both directions to balance at the thermal weight exp(−E/kT) of each arrangement, a hop from i to j needs the factors nᵢ and 1 + nⱼ. The 1 is spontaneous emission, and the nⱼ is stimulated emission, as in a laser.</p>
    <h2>What it does to the odds</h2><p>Twelve strangers have twelve ways to put one of them upstairs and leave the rest at home. Bosons have one. With more people upstairs the strangers’ lead in ways grows quickly, and that is why strangers are so rarely all at home together. The bars show the exact chances and the dots what this run has seen after its first three seconds.</p>
    <h2>Sealed bosons</h2><p>Choose Sealed bosons to cut the second building off from the bath. Its energy is then fixed and every arrangement of it is equally likely. The number at home still fluctuates, and the temperature drops out. An open crowd has the extra spread that comes from its changing energy. These five floors form a finite model with no phase transition.</p>`,
});
