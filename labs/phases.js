import { define, range } from "./kit/define.js";
import { label, stroke, hot, cold, ink, soft, paper, round, samples, repeat } from "./space.js";
import { axes } from "./stat-axes.js";
import { pressure, coexistence, equilibriumFluid } from "../js/phases.js";

const fixed = x => x.toFixed(3).replace("-", "−");
const pct = x => (100*x).toFixed(1) + "%";
const vMin = .5, vMax = 4.5;

// A top view of a fixed cross-section cell. Length represents volume,
// particle count represents moles. Dot placement is schematic.
function region(start, length, count, colour) {
  if (length <= 0) return "";
  const r = Math.min(2.75, length / 2);
  return stroke("M" + start + " 52h" + length + "v148h-" + length + "Z", "none", 0, colour, 'fill-opacity=".11"')
    + '<g fill="' + colour + '">' + repeat(count, i => {
      const x = start + r + (length - 2*r) * (i+.5) / count;
      const y = 57 + 138 * ((i * .618033989 + .5) % 1);
      return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}"/>`;
    }) + "</g>";
}

function stage({ volume, p, fraction, sat, state }) {
  const left = 21, scale = 92, w = volume * scale, x = round(left + w);
  const liquid = fraction === null ? 0 : (fraction === 0 ? w : (1-fraction) * sat.liquid * scale);
  const vapour = Math.round(96 * fraction);
  const contents = fraction === null ? region(left, w, 96, ink)
    : region(left, liquid, 96-vapour, cold) + region(left+liquid, w-liquid, vapour, hot)
      + (fraction > 0 && fraction < 1 ? stroke("M"+round(left+liquid)+" 52v148", ink, 1.8) : "");
  const key = fraction === null ? label(255, 287, "No liquid–vapour boundary", soft, 20)
    : stroke("M21 266h468", "var(--trough)", 8)
      + stroke("M21 266h"+round(468*(1-fraction)),cold,8)
      + stroke("M489 266h-"+round(468*fraction),hot,8)
      + label(21,301,"Liquid  "+pct(1-fraction),cold,21,"start")
      + label(489,301,"Vapour  "+pct(fraction),hot,21,"end");
  return label(left, 27, state, ink, 23, "start")
    + label(489, 27, "p / pc = " + fixed(p), soft, 20, "end")
    + contents + stroke("M464 52H21V200H464", soft, 2.5)
    + stroke("M"+x+" 126h44",soft,10) + stroke("M"+x+" 126h44",paper,6)
    + stroke("M"+(x+44)+" 108v36", ink, 5)
    + stroke("M"+x+" 52h13v148h-13Z",ink,2,"var(--trough)")
    + repeat(10, i => stroke(`M${left+i*46} 200v${i%2 ? 6 : 11}`,soft,1.5)
      + (i%2 ? "" : label(left+i*46,233,i/2,soft,18)))
    + label(489,233,"v / vc",ink,18,"end") + key;
}

// The pressure plot keeps a fixed window so equal areas have the same
// scale as temperature changes. Show an arrow for strong compression.
function isotherm({ temp, volume, p, sat }) {
  const top = 2;
  const { x,y,grid,curve,dot } = axes({ x:[vMin,vMax], y:[-.5,top],
    xticks:[.5,1,2,3,4,4.5], yticks:[-.5,0,.5,1,1.5,2],
    xlabel:"Molar volume  v / vc", ylabel:"Pressure  p / pc",
    title:"Isotherm at T / Tc = "+temp.toFixed(2), value:"p / pc = "+fixed(p) });
  const raw = (a,b) => samples(140, u => {
    const v = a + (b-a)*u;
    return [v,pressure(temp,v)];
  });
  let low = vMin, high = 1;
  if (pressure(temp, vMin) > top) {
    for (let i = 0; i < 40; i++) {
      const v = (high+low)/2;
      if (pressure(temp,v) > top) low = v;
      else high = v;
    }
  }
  let svg = grid;
  if (temp < 1) {
    const { liquid:a, vapour:b, p:q } = sat;
    // The cubic at p_sat has root product 1/p_sat.
    const middle = 1/(q*a*b);
    const fill = (points,colour) => stroke("M"+points.map(([v,p])=>x(v)+" "+y(p)).join("L")+"Z",
      "none",0,colour,'fill-opacity=".27"');
    svg += fill(raw(a,middle),cold) + fill(raw(middle,b),hot)
      + curve(raw(a,b),soft,2,'stroke-dasharray="5 4"')
      + curve(raw(low,a),ink) + curve(raw(b,vMax),ink)
      + curve([[a,q],[b,q]],cold,3.5) + dot(a,q,cold,4.5) + dot(b,q,cold,4.5);
  } else {
    svg += curve(raw(low,vMax),ink);
    if (temp === 1) svg += dot(1,1,cold,6);
  }
  return svg + (p > top
    ? stroke("M"+x(volume)+" 61V41m-7 8 7-8 7 8",hot,3)
    : dot(volume,p,hot,6));
}

const dome = samples(100, u => {
  const temp = 1-.2*(1-u)**2;
  return { temp, ...coexistence(temp) };
});
const boundary = [...dome.map(s=>[1/s.vapour,s.temp]), ...dome.slice().reverse().map(s=>[1/s.liquid,s.temp])];

function phaseMap({ temp,volume,sat }) {
  const { grid,x,y,dot,curve } = axes({ x:[.2,2], y:[.8,1.15],
    xticks:[.2,.5,1,1.5,2], yticks:[.8,.9,1,1.1,1.15],
    xlabel:"Density  ρ / ρc", ylabel:"Temperature  T / Tc",
    title:"Coexistence curve", value:"ρ / ρc = "+fixed(1/volume) });
  const zone = (t,text) => Math.abs(t-temp)<.04 ? "" : label(x(1),y(t),text,soft,18);
  return grid + stroke("M"+boundary.map(([d,t])=>x(d)+" "+y(t)).join("L")+"Z","none",0,cold,'fill-opacity=".12"')
    + curve(boundary,cold) + zone(1.09,"One phase")
    + zone(.88,"Two phases")
    + (temp < 1 ? curve([[1/sat.vapour,temp],[1/sat.liquid,temp]],soft,2,'stroke-dasharray="6 4"') : "")
    + dot(1,1,ink,6) + dot(1/volume,temp,hot,6);
}

function info({ temp, volume, fraction, p, sat, state },key) {
  const mixed = fraction > 0 && fraction < 1;
  const note = mixed
    ? "Both phases have the same temperature and pressure. The ruler shows volume, while the bar counts moles. A small amount of vapour can fill most of the cell."
    : temp < 1 ? "Between the two saturation volumes the pressure stays constant as the liquid evaporates. The two shaded areas on the isotherm are equal."
    : temp === 1 ? "At the critical point the two phases have equal density. The isotherm has a horizontal inflection there."
    : "Above the critical temperature, compression increases the density continuously. There is no liquid–vapour interface.";
  return {
    variables: [["T","Temperature",temp.toFixed(2)+" Tc"],["v","Molar vol.",volume.toFixed(2)+" vc"],
      ["p","Pressure",fixed(p)+" pc"],["x","Vapour",fraction===null?"—":pct(fraction)]],
    caption: fraction === null ? "One phase · fixed amount" : "Mole fractions · fixed amount",
    substitution: mixed
      ? `x = (${volume.toFixed(2)} − ${fixed(sat.liquid)}) / ${fixed(sat.vapour-sat.liquid)}`
      : `ρ / ρc = 1 / ${volume.toFixed(2)} ≈ ${fixed(1/volume)}`,
    rows: [["State",state],["Density",fixed(1/volume)+" ρc"],["Saturation pressure",sat ? fixed(sat.p)+" pc":"—"],
      ["Liquid volume at saturation",sat ? fixed(sat.liquid)+" vc":"—"],
      ["Vapour volume at saturation",sat ? fixed(sat.vapour)+" vc":"—"]],
    legend: key==="map" ? [["Coexistence",cold],["Critical",ink],["State",hot]]
      : temp < 1 ? [["Raw loop",soft],["Plateau",cold],["State",hot]]
      : [["Isotherm",ink],...(temp===1 ? [["Critical",cold]]:[]),["State",hot]],
    note,
    description: `Van der Waals cell. ${state}. Reduced temperature ${temp}, volume ${volume}, equilibrium pressure ${fixed(p)}.`
      + (fraction === null ? "" : ` The vapour mole fraction is ${pct(fraction)}.`),
  };
}

export const phases = define({
  name:"phases", title:"Liquid and vapour", tab:"Phases", stats:true, static:true,
  line:"Drag the piston to compress a van der Waals fluid at fixed temperature. Where does the liquid first appear?",
  params:{
    temp:range("Temperature", [.8,1.15,.01], .85, {unit:"Tc", text:t=>t.toFixed(2)}),
    volume:range("Molar volume", [vMin,vMax,.01], 1.5, {unit:"vc", text:v=>v.toFixed(2)}),
  },
  inspect(surface,plot,x,y,{volume}) {
    if (surface==="stage") {
      if (y<43 || y>234) return null;
      const dx = x-(21+volume*92);
      const grip = y<202 && dx>=-8 && (dx<=20 || (dx<=56 && Math.abs(y-126)<=36));
      return {key:"volume",at:u=>grip ? volume+(u-x)/92 : (u-21)/92};
    }
    if (y<38 || y>264) return null;
    return {key:"volume",at:u=>plot==="map" ? 1/(.2+1.8*Math.max(0,u-79)/410) : vMin+(vMax-vMin)*(u-79)/410};
  },
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({temp,volume}) {
    const s = equilibriumFluid(temp,volume);
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  plots:["isotherm","map"], plotLabels:["Isotherm","Phase map"], stageLabel:"Cell",
  pictures:{stage,chart:(s,key)=>key==="map"?phaseMap(s):isotherm(s)}, info,
  resultTitle:"Phase equilibrium",
  presets:[["Two phases",{temp:.85,volume:1.5}],["Critical",{temp:1,volume:1}],["Above Tc",{temp:1.1,volume:1}]],
  tryIt:"Start with two phases. Expand the cell until the liquid disappears. Repeat above the critical temperature and compare the pressure curves.",
  tex:String.raw`p_r=\frac{8T_r}{3v_r-1}-\frac{3}{v_r^2},\qquad \int_{v_l}^{v_g}\!(p-p_{\rm sat})\,dv=0`,
  formula:"Reduced pressure equals 8 times reduced temperature divided by (3 times reduced volume minus 1), minus 3 divided by reduced volume squared. The equal-area integral of pressure minus saturation pressure vanishes.",
  guide:`<h2>A one-component fluid</h2>
    <p>Set the bath temperature and total volume for a fixed amount of fluid. Each setting shows an equilibrium state. The van der Waals equation is a mean-field model with attraction a and excluded molar volume b. Subscript r divides a quantity by its critical value. These are Tc = 8a/(27Rb), pc = a/(27b²) and vc = 3b.</p>
    <h2>Maxwell’s equal areas</h2>
    <p>Below Tc the dashed loop includes mechanically unstable states. A horizontal line replaces it between the coexisting liquid and vapour volumes. The positive and negative areas cancel, giving equal chemical potentials. An upward arrow marks pressure above the plot window.</p>
    <p>Both phases share a temperature. Blue and orange identify liquid and vapour in the cell. The vapour mole fraction x follows the lever rule v = (1 − x)vₗ + xvᵍ. The piston marks total volume in units of the critical volume for the sample. The 96 dots represent equal portions of matter rounded to the nearest whole dot.</p>
    <h2>Phase map</h2>
    <p>Inside the dome the dashed line connects the two equilibrium densities. Density is the reciprocal of molar volume in reduced units. The dome closes at the critical point. Surface tension, gravity, freezing and nucleation delays are neglected.</p>
    <p>See D. V. Schroeder, An Introduction to Thermal Physics, §5.3, and D. C. Johnston, Advances in Thermodynamics of the van der Waals Fluid (2014).</p>`,
});
