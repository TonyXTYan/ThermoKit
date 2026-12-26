import { define, range } from "./kit/define.js";
import { label, stroke, round, samples, hot, cold, ink, soft } from "./space.js";
import { axes } from "./stat-axes.js";
import { radiation } from "../js/radiation.js";
import { blackbodyRGB } from "../js/blackbody.js";

const log = Math.log2;
const wavelengths = [.125,.25,.5,1,2,4,8,16,32];
const pretty = x => String(+x.toPrecision(3));
const unit = x => pretty(x)+" µm";
const superscript = n=>[...String(n)].map(c=>c==="-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c]).join("");
function fmt(x) {
  if ((x>=.01 && x<10000) || x===0) return pretty(x);
  const [m,e] = x.toExponential(2).split("e");
  return m+" × 10"+superscript(+e);
}
const region = w=>w<.38 ? "Ultraviolet" : w>.78 ? "Infrared" : "Visible";

// The ray directions, hue bar and positions of wave crests are schematic.
// Only the ruler and the graph map wavelength to a calibrated position.
function wave(x,y,width,cycles,amplitude,colour) {
  return stroke("M"+samples(128,t=>round(x+t*width)+" "+round(y-amplitude*Math.sin(2*Math.PI*t*cycles))).join("L"),colour,2.5);
}

function stage({T,wavelength,planck}) {
  const rgb = "rgb("+blackbodyRGB(T)+")";
  const x = w=>round(32+446*(log(w)+3)/8);
  const u = x(wavelength);
  const band = [[.38,"#8e5cff"],[.45,"#426cff"],[.49,"#29cae6"],[.535,"#56df84"],
    [.58,"#ffe45a"],[.625,"#ff903c"],[.7,"#bd2648"]];
  return label(117,21,"Cavity · "+T+" K",ink,20)
    +label(363,21,"Probe · "+unit(wavelength),ink,20)
    +stroke("M205 115A89 89 0 1 0 205 145",soft,16,"var(--well)")
    +stroke("M205 115A89 89 0 1 0 205 145",rgb,11)
    +wave(67,89,100,2,10,hot)+wave(47,130,141,4,14,cold)+wave(68,171,100,3,12,soft)
    +stroke("M188 130H258m-9 -6 9 6 -9 6",ink,2.3)
    +stroke("M270 100H284V160H270Z",soft,2,"var(--trough)")
    +wave(284,130,171,7-(log(wavelength)+3)*.75,15,hot)
    +stroke("M455 102V158H474V102Z",ink,2,"var(--trough)")
    +label(370,79,region(wavelength),hot,20)
    +label(370,190,fmt(planck),ink,22)+label(370,213,"W / (m² sr µm)",soft,17)
    +stroke("M32 264H478","var(--edge)",9)
    +band.map(([w,c],i)=>stroke("M"+x(w)+" 264H"+x(band[i+1]?.[0]??.78),c,9)).join("")
    +wavelengths.map(w=>stroke("M"+x(w)+" 269V276",soft,1.5)+label(x(w),296,w,soft,16)).join("")
    +stroke(`M${u} 258l-7 -13h14Z`,hot,1.5,hot);
}

function spectrum(s,plot) {
  const ratio = plot==="ratio";
  const {x,y,grid,curve,dot} = axes({x:[-3,5],y:ratio ? [0,1] : [-2,12],xticks:[],
    yticks:ratio ? [0,.25,.5,.75,1] : [],xlabel:"Wavelength (µm, log scale)",
    ylabel:ratio ? "Planck / Rayleigh–Jeans" : "W / (m² sr µm)",
    title:ratio ? "Classical limit" : "Spectral radiance",value:"Peak · "+unit(s.peak)});
  const ticks = wavelengths.map(w=>stroke("M"+x(log(w))+" 40V258","var(--grid)",1)
      +label(x(log(w)),279,w,soft,16)).join("")
    + (ratio ? "" : [-2,0,2,4,6,8,10,12].map(v=>stroke("M79 "+y(v)+"H489","var(--grid)",1)
      +label(70,y(v)+5,"10"+superscript(v),soft,16,"end")).join(""));
  const visible = stroke("M"+x(log(.38))+" 40H"+x(log(.78))+"V258H"+x(log(.38))+"Z","none",0,soft,'fill-opacity=".15"');
  const guide = curve([[log(s.wavelength),ratio ? 0 : -2],[log(s.wavelength),ratio ? 1 : 12]],soft,1.6,'stroke-dasharray="5 4"');
  const points = samples(240,f=>radiation({T:s.T,wavelength:2**(8*f-3)}));
  let svg = grid+ticks+visible+guide;
  if (ratio) return svg+curve([[-3,1],[5,1]],cold,2.4,'stroke-dasharray="6 5"')
    +curve(points.map(p=>[log(p.wavelength),p.ratio]))+dot(log(s.wavelength),s.ratio);
  // Omit radiances below the fixed scale instead of drawing a false floor.
  const v = p=>Math.log10(p.planck);
  const planck = points.filter(p=>v(p)>=-2).map(p=>[log(p.wavelength),v(p)]);
  if (planck[0][0]>-3) {
    const prev = points[points.length-planck.length-1];
    const [u,b] = planck[0];
    planck.unshift([u-(8/240)*(b+2)/(b-v(prev)),-2]);
  }
  svg += curve(points.map(p=>[log(p.wavelength),Math.log10(p.rj)]),cold,2.8,'stroke-dasharray="7 5"')
    +curve(planck)+dot(log(s.wavelength),Math.log10(s.rj),cold);
  if (v(s)>=-2) return svg+dot(log(s.wavelength),v(s));
  const a = x(log(s.wavelength));
  return svg+stroke(`M${a-5} 249l5 8 5 -8`,hot,2.5);
}

export const radiationLab = define({
  name:"radiation",tab:"Blackbody",title:"Blackbody radiation",stats:true,static:true,
  line:"Drag along the wavelength ruler or graph to tune the detector. Compare the light escaping a hot cavity with the classical prediction.",
  tex:String.raw`B_\lambda(T)=\frac{2hc^2}{\lambda^5}\,\frac{1}{e^{hc/(\lambda k_\mathrm{B}T)}-1}`,
  formula:"Planck spectral radiance Bλ = 2hc² / (λ⁵ (exp(hc/(λ k T)) − 1))",
  params:{
    T:range("Cavity temperature",[300,12000,50],5800,{unit:"K"}),
    probe:range("Probe wavelength",[-3,5,.02],-1,{text:v=>unit(2**v)}),
  },
  presets:[["Room",{T:300,probe:3}],["Sun",{T:5800,probe:-1}],["Blue star",{T:12000,probe:-2}]],
  plots:["radiance","ratio"],plotLabels:["Radiance","Ratio"],stageLabel:"Cavity",
  inspect(surface,plot,x,y) {
    if (surface==="stage") return y>=231 ? {key:"probe",at:u=>(u-32)*8/446-3} : null;
    return y>=38 && y<=264 ? {key:"probe",at:u=>(u-79)*8/410-3} : null;
  },
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({T,probe}) {
    const s = radiation({T,wavelength:2**probe});
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  pictures:{stage,chart:spectrum},
  info({T,wavelength,peak,flux,planck,rj,ratio},plot) {
    return {
      variables:[["T","Cavity",T+" K"],["λ","Probe",unit(wavelength)],["λₘ","Peak",unit(peak)],["M","Flux",fmt(flux)+" W/m²"]],
      substitution:"λₘ T ≈ "+peak.toPrecision(4)+" × "+T+" ≈ 2898 µm K",
      rows:[["Planck",fmt(planck)],["Rayleigh–Jeans",fmt(rj)],["Planck / classical",fmt(ratio)],["Peak region",region(peak)]],
      caption:"Brightened hue · wavelength in µm",
      legend:plot==="ratio" ? [["Ratio",hot],["Agreement",cold],["Visible",soft]] :
        [["Planck",hot],["Rayleigh–Jeans",cold],["Visible",soft]],
      note:"Radiance is in W/(m² sr µm). "+(planck<.01 ? "The down arrow on Radiance marks a value below the plotted range." :
        "The shaded band spans visible wavelengths. The vertical line follows the probe."),
      description:"A cavity at "+T+" K with its displayed colour brightened. The "+unit(wavelength)+" probe reads "+fmt(planck)+" W per square metre per steradian per micrometre.",
    };
  },
  resultTitle:"At the probe",
  tryIt:"Choose Sun. Move the probe towards the ultraviolet. Which law predicts an increasing radiance? Then open Ratio and move towards the infrared.",
  guide:`<h2>What escapes the aperture?</h2><p>An ideal cavity in thermal equilibrium emits blackbody radiation through a small hole. The filtered detector reads radiance per unit wavelength and solid angle. The cavity hue is brightened to show colour even at room temperature. Rays and wave crests are schematic. The wavelength ruler and slider are logarithmic.</p>
    <h2>The ultraviolet catastrophe</h2><p>Classical equipartition predicts Bλ = 2ckT/λ⁴. Integrating this over all wavelengths would give infinite power. Planck's quantised modes of energy hc/λ suppress the shortest wavelengths. Their ratio to the classical prediction is x/(exp(x) − 1) with x = hc/(λkT). In the long-wavelength limit it approaches one. Both axes of Radiance are logarithmic.</p>
    <h2>Peak and total flux</h2><p>Wien's displacement law gives λₘ T ≈ 2898 µm K for the peak per wavelength. Integrating Planck's law over wavelength and the outgoing hemisphere gives M = σT⁴. Here c is the speed of light, h is Planck's constant and k is Boltzmann's constant.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 7, and the SI defining constants in the BIPM <i>SI Brochure</i>.</p>`,
});
