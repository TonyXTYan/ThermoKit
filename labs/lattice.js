import { define, range, choice } from "./kit/define.js";
import { label, stroke, hot, cold, ink, soft, wall, round, samples } from "./space.js";
import { axes, timeAxis } from "./stat-axes.js";
import { spontaneous, isingCritical } from "../js/ising.js";
import { coexistence } from "../js/phases.js";
import { latticeSimulation, latticeWindow } from "../js/lattice.js";

const end = latticeWindow;
const fixed = (n,d=2) => n.toFixed(d).replace("-", "−");
// Resolve a single particle or vacancy even at the largest width.
const pct = n => fixed(n*100,n>0 && n<1 && Math.min(n,1-n)<.0005 ? 2 : 1)+"%";
const dash = 'stroke-dasharray="5 5"';
const target = "var(--paper)";
const credit = 'Inspired by <a href="https://vilas.us/simulations/liquidvapor/" target="_blank" rel="noopener noreferrer">Vilas Winstein’s liquid–vapour simulation</a>.';

// Integer view coordinates keep the two drawings aligned at every size.
// The thermodynamic state is independent of which representation we show.
function stage({params:{size,representation},cells,rho}) {
  const spins = representation === "spins";
  // On the larger grids a stroke would be narrower than a screen pixel.
  const signs = spins && size<=32;
  const paths = ["",""];
  for (let i=0;i<cells.length;i++) {
    const n = cells[i], x = (i%size)*10, y = Math.floor(i/size)*10;
    if (signs) {
      paths[n] += "M"+(x+1)+" "+(y+5)+"h8"+(n ? "m-4 -4v8" : "");
    } else if (n) {
      let width = 1;
      if (size > 32) while ((i+1)%size && cells[i+1]) { i++; width++; }
      paths[1] += size > 32 ? "M"+x+" "+y+"h"+(width*10)+"v10h-"+(width*10)+"Z"
        : "M"+(x+1)+" "+(y+1)+"h8v8h-8Z";
    }
  }
  const filled = Math.round(cells.length*rho), edge = round(280-248*rho);
  const field = signs ? paths.map((d,k) => d ? stroke(d,k ? cold : hot,2.1) : "").join("")
    : paths[1] ? stroke(paths[1],"none",0,cold,'shape-rendering="crispEdges"') : "";
  return '<g class="lattice-grid">'+stroke("M12 12h288v288H12Z",soft,1,spins && !signs ? hot : wall)
    + '<g transform="translate(12 12) scale('+288/(size*10)+')">'+field+'</g></g>'
    + stroke("M340 32V280",wall,19) + stroke("M340 280V"+edge,cold,19)
    + stroke("M326 32h28M326 156h28M326 280h28",soft,1.5) + stroke("M325 "+edge+"h30",ink,3)
    + label(428,47,spins ? "+1 spins" : "Occupied",cold,20) + label(428,78,filled,ink,26)
    + label(428,143,spins ? "Mean spin" : "Density",soft,19)
    + label(428,177,spins ? fixed(2*rho-1,3) : pct(rho),ink,30)
    + label(428,247,spins ? "−1 spins" : "Vacant",spins ? hot : soft,20) + label(428,278,cells.length-filled,ink,26);
}

function phase({params:{temp,mu},critical}) {
  const {x,y,grid,curve,dot} = axes({x:[.15,1.2],y:[-3,-1],xticks:[.15,.3,.45,.6,.75,.9,1.05,1.2],
    xlabel:"Temperature  kBT / ε",ylabel:"Potential  μ / ε",title:"Drag to set the bath",value:"Critical T ≈ "+fixed(critical,3)});
  const xc = x(critical);
  return '<g class="bath-map"><rect x="79" y="40" width="410" height="218" fill="transparent"/>'
    + stroke("M79 40H"+xc+"V149H79Z","none",0,cold,'opacity=".12"')
    + stroke("M79 149H"+xc+"V258H79Z","none",0,hot,'opacity=".1"')
    + grid + curve([[.15,-2],[critical,-2]],ink,3) + curve([[critical,-2],[1.2,-2]],soft,1.4,dash)
    + label(160,92,"Liquid",cold,20) + label(160,218,"Vapour",hot,20)
    + label(366,110,"One phase",soft,19)
    + dot(critical,-2,hot,6)
    + '<circle cx="'+x(temp)+'" cy="'+y(mu)+'" r="10" fill="none" stroke="'+target+'" stroke-width="6"/>'
    + '<circle cx="'+x(temp)+'" cy="'+y(mu)+'" r="10" fill="none" stroke="'+cold+'" stroke-width="3"/>'
    + dot(temp,mu,cold,3.5) + '</g>';
}

// Both materials have their own critical units. Calculate the equilibrium
// curves just once. A high-order spacing resolves the 1/8 power at Tc.
let branches;
function compare({params:{temp},critical,rho}) {
  const reduced = temp / critical;
  const {grid,curve,dot} = axes({x:[0,2],y:[.8,1],xlabel:"Density  ρ / ρc",ylabel:"Temperature  T / Tc",
    title:"Coexistence densities",value: reduced < .8 || reduced > 1 ? "Bath outside plot" : "T / Tc = "+fixed(reduced,3)});
  if (!branches) {
    const states = samples(90,u => {
      const t = 1 - .2*(1-u)**6, m = spontaneous(t*isingCritical);
      const {liquid,vapour} = coexistence(t);
      return {t,gas:[1-m,1+m],fluid:[1/vapour,1/liquid]};
    });
    branches = ["gas","fluid"].map(key => states.map(s => [s[key][0],s.t])
      .concat(states.slice().reverse().map(s => [s[key][1],s.t])));
  }
  return grid + curve(branches[0],cold,3) + curve(branches[1],hot,3)
    + label(284,226,"Two-phase mixtures",soft,18)
    + (reduced>=.8 && reduced<=1 ? dot(2*rho,reduced,ink,6) : "");
}

function chart(f,key) {
  if (key === "phase") return phase(f);
  if (key === "compare") return compare(f);
  if (key === "range") {
    const {values,length} = f.correlation, limit = f.params.size/2;
    const {grid,curve,dot} = axes({x:[0,limit],y:[-1,1],xlabel:"Separation  r  (sites)",ylabel:"C(r) / C(0)",
      title:"Spatial correlation",value: !values.length ? "Uniform grid" : length == null ? "No crossing" : "1/e at "+fixed(length)+" sites"});
    return grid + curve([[0,0],[limit,0]],soft,1) + curve([[0,1/Math.E],[limit,1/Math.E]],hot,2,dash)
      + curve(values.map((v,i)=>[i,v]),cold,2.5) + (length==null ? "" : dot(length,1/Math.E,ink));
  }
  const bounds = f.window ?? [Math.max(0,f.step-end),Math.max(end,f.step)];
  const start = f.step+1-f.history.length, first = Math.max(start,bounds[0]);
  const {grid,curve,dot} = axes({...timeAxis(bounds,"Monte Carlo sweeps"),y:[0,1],
    ylabel:"Occupied fraction  ρ",title:"Density history",value:"ρ = "+fixed(f.rho,4)});
  return grid + curve(f.history.slice(first-start).map((v,i)=>[first+i,v]),cold,2.5) + dot(f.step,f.rho,ink);
}

function info({params:{temp,mu,size,brush,radius},critical,field,rho,step,n,sigma,correlation},key) {
  const {length,values} = correlation;
  const scale = length == null ? (values.length ? "Beyond plot" : "Uniform grid") : fixed(length)+" sites";
  const lower = temp < critical;
  const state = temp === critical && mu === -2 ? "Critical point" : !lower ? "Single phase" : mu === -2 ? "Coexistence" : mu > -2 ? "Liquid" : "Vapour";
  const legends = {
    phase:[["Coexistence",ink],["Critical point",hot],["Bath",cold]],
    trace:[["Density",cold],["Now",ink]],range:[["Snapshot",cold],["1/e",hot]],
    compare:[["Lattice gas",cold],["van der Waals",hot],...(temp/critical>=.8 && temp/critical<=1 ? [["Now",ink]] : [])],
  };
  const notes = {
    phase:"The solid line marks bulk coexistence. Increasing μ favours filling sites. At the critical point liquid and vapour become indistinguishable.",
    trace:"The spread σρ uses up to 60 completed sweeps, including relaxation. Successive grids are correlated.",
    range:"The first crossing of 1/e estimates a domain size along the lattice axes. A uniform grid has zero variance, so the normalised curve cannot be drawn.",
    compare:"The two curves use each model’s own critical units. Within the plotted range the dot shows this finite grid, even away from coexistence. Try μ/ε = −2 and kBT/ε = 0.52.",
  };
  return {
    variables:[["T","Bath",fixed(temp)+" ε/kB"],["μ","Potential",fixed(mu)+" ε"],
      ["σρ","Spread",sigma==null ? "—" : fixed(sigma,4)],["ξ","1/e range",length==null ? "—" : fixed(length)+" sites"]],
    substitution:"m = 2ρ − 1 ≈ "+fixed(2*rho-1,3),
    rows:[["Bulk equilibrium",state],["Mean occupancy",pct(rho)],["Density spread · "+n+(n===1 ? " sweep" : " sweeps"),sigma==null ? "—" : fixed(sigma,4)],
      ["Correlation range",scale],["Ising field h/J",fixed(field)]],
    caption:"Paint "+(brush==="fill" ? "liquid" : "vapour")+" · "+(radius===0 ? "one site" : "radius "+radius)+" · "+size+" × "+size,
    legend:legends[key],note:notes[key],
    description:size+" by "+size+" periodic lattice after "+step+(step===1 ? " sweep. " : " sweeps. ")+pct(rho)+" occupied. Drag to paint.",
  };
}

export const lattice = define({
  name:"lattice", tab:"Lattice gas", title:"Liquid–vapour lattice gas", stats:true,
  line:"Paint a droplet or a bubble on the grid. Drag the ring on the phase diagram to change the bath. Each edit starts a new trace from the current grid.",
  params:{
    temp:range("Temperature",[.15,1.2,.01],.48,{unit:"ε/kB",text:n=>fixed(n)}),
    mu:range("Chemical potential",[-3,-1,.01],-2,{unit:"ε",text:n=>fixed(n)}),
    brush:choice("Paint", [["fill","Liquid"],["empty","Vapour"]],"fill",{look:true}),
    radius:range("Brush radius",[0,12,1],4,{whole:true,unit:"sites",look:true}),
    representation:choice("Show sites as",[["sites","Occupancy"],["spins","Ising spins"]],"sites",{look:true}),
    size:choice("Sites per side",[16,32,64,96,128].map(n=>[n,String(n)]),64,{whole:true}),
    start:choice("Prepare a new grid",[["random","Mix"],["slab","Slab"],["drop","Drop"],["bubble","Bubble"],["liquid","Full"],["vapour","Empty"]],"random"),
    density:range("Initial filling probability",[0,100,1],50,{whole:true,unit:"%",when:p=>p.start==="random"}),
    extent:range("Initial radius / width",[5,45,1],24,{whole:true,unit:"%",when:p=>["drop","bubble"].includes(p.start)}),
    pace:range("Playback speed",[1,60,1],18,{whole:true,unit:"sweeps/s",look:true}),
    compute:choice("Computation",[["auto","Auto · WebGL 2"],["cpu","CPU"]],"auto"),
  },
  clock:{end,step:1,pace:p=>p.pace,unit:"sweeps"},simulate:latticeSimulation,
  plots:["phase","trace","range","compare"],plotLabels:["Phase","Trace","Range","Compare"],
  stageLabel:"Grid",pictures:{stage,chart},info,resultTitle:"Lattice statistics",
  presets:[["Separate",{start:"random",density:50,temp:.4,mu:-2}],["Evaporate",{start:"drop",extent:30,temp:.5,mu:-2.12}],
    ["Nucleate",{start:"vapour",temp:.44,mu:-1.92,brush:"fill"}],["Near critical",{start:"random",density:50,temp:.57,mu:-2}]],
  tryIt:"Start with Nucleate. Paint a few liquid seeds of different sizes. Which ones survive? Switch to Ising spins to see the same pattern as a magnet.",
  credit:'<p>'+credit+'</p><p>Compare with <a href="#ising">Ising</a> or <a href="#phases">van der Waals</a>.</p>',
  tex:String.raw`E-\mu N=-\varepsilon\!\sum_{\langle i,j\rangle} n_i n_j-\mu\sum_i n_i`,
  formula:"E − μN equals −ε times occupied neighbour pairs minus μ times the particle count.",
  guide:`<h2>A reservoir of particles</h2>
    <p>Each site is empty (n = 0) or occupied (n = 1). A pair of occupied nearest neighbours contributes −ε, with ε positive. Count each pair once. Opposite edges meet, including when you paint. With the grid focused, use the arrow keys to move and Space or Enter to paint.</p>
    <p>The grand canonical reservoir supplies heat and particles. A site with k occupied neighbours fills with probability 1 / [1 + exp(−(kε + μ)/(kBT))]. Each Monte Carlo sweep updates one checkerboard colour, then the other. These are sampling steps. Droplet lifetimes have no calibration in seconds and the model omits fluid flow.</p>
    <h2>Prepare and replay</h2>
    <p>Drag the phase marker or use the sliders. Painting or changing the bath keeps the grid and restarts the clock. The timeline replays from that preparation. Share saves it with the random seed. Choose a starting pattern to discard edits. Auto uses WebGL 2 when available for short advances and falls back to CPU for long seeks or unsupported devices.</p>
    <h2>One lattice, two languages</h2>
    <p>Blue sites have spin +1 and orange sites have spin −1. At widths of 16 and 32 you can read the signs directly. With s = 2n − 1 the Ising coupling is J = ε/4 and h = μ/2 + ε. The mean spin m = 2ρ − 1. On the infinite square lattice the coexistence line μ = −2ε ends at kBTc/ε = 1 / [2 ln(1 + √2)] ≈ 0.5673. The dashed continuation has a single phase. A finite grid may switch phases or remain metastable. At μ = −2ε its ensemble mean density is exactly ½ by particle–hole symmetry. A single run may spend most of its time in one phase.</p>
    <p>Compare shows the infinite lattice densities (1 ± |m|)/2 from Yang’s spontaneous magnetisation and the Maxwell construction for a van der Waals fluid. Each axis uses that model’s own critical value. Only the lattice gas is simulated.</p>
    <h2>Measurements</h2>
    <p>Density ρ is the occupied fraction. σρ is its population standard deviation over the last 60 completed sweeps or fewer. It includes transients. Range measures C(r) = mean[nᵢ nᵢ₊ᵣ] − ρ² across rows and columns of one snapshot. ξ interpolates the first crossing of C(r)/C(0) through 1/e. This finite-grid estimate can reflect domain sizes and cannot establish the equilibrium correlation length.</p>
    <p>See L. Onsager, Physical Review 65, 117 (1944) and C. N. Yang, Physical Review 85, 808 (1952). ${credit} ThermoKit’s implementation is independent.</p>`,
});
