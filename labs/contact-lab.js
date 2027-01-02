import { define, range, choice } from "./kit/define.js";
import { contactStage, bodyAt, under, spots } from "./contact.js";
import { contactChart, names, hiddenAway } from "./contact-plot.js";
import { heatInfo, heatGuide, guesses } from "./contact-ui.js";
import { heatFlow, clock, micro, monatomic, settling, conductance } from "../js/heat-flow.js";
import { contact } from "../js/contact.js";
import { isSpins } from "../js/bodies.js";
import { tools } from "../js/heat-flow.js";

const law = p => !micro(p), known = p => p.show==="shown", never = () => false;
const materials = [["helium","Helium"],["argon","Argon"],["nitrogen","Nitrogen"],["copper","Copper"],["magnets","Magnets"]];
const kelvin = (label, value) => range(label,[150,900,5],value,{ unit:"K", when:known });
const amount = (label, value) => range(label,[.5,4,.1],value,{ unit:"mol" });
const gases = { ma:"helium", mb:"argon" };
const pairs = { energy:{ ta:600, tb:300, na:1, nb:2, ...gases }, same:{ ta:400, tb:400, na:1, nb:2, ...gases }, argon:{ ta:300, tb:750, na:3, nb:1, ...gases }, magnets:{ ta:600, tb:300, na:1, nb:2, ma:"helium", mb:"magnets" } };

// An address from before this lab had a clock: `t` was the part of the heat that had passed.
// It opens as the same two gases at the same temperatures, joined and without a thermometer.
const old = has => !["joined","link","probe","ma","mb","how","show"].some(has);
const wait = (p, part) => -settling(conductance("copper"),p.na*(+p.dim)/2*8.31446261815324,p.nb*(+p.dim)/2*8.31446261815324)*Math.log(Math.max(1-part,1e-6));
function opening(options) {
  const t = Number(options.get("t"));
  if (!old(k => options.has(k))) {
    // A thermometer comes only with hidden temperatures.
    if (!options.has("probe") || options.get("show")==="hidden") return options;
    const without = new URLSearchParams(options);
    without.delete("probe");
    return without;
  }
  const next = new URLSearchParams(options);
  if (options.get("play")==="on") next.set("joined","on");
  if (!options.has("t") || !Number.isFinite(t) || !(t>0)) return next;
  const number = (key, value) => { const { min, max } = temperature.params[key], v = Number(options.get(key) ?? value); return options.get(key)!=="" && Number.isFinite(v) ? Math.min(max,Math.max(min,v)) : value; };
  const p = { dim:options.get("dim")==="2" ? "2" : "3", ta:number("ta",600), tb:number("tb",300), na:number("na",1), nb:number("nb",2) };
  const now = contact(p,Math.min(1,t)), sim = heatFlow({ ...gases, ...p, joined:"on", link:"copper", probe:"off", show:"shown", how:"law" },{ random:Math.random }), state = sim.save();
  Object.assign(state.s,{ U:[now.ua,now.ub], q:now.q, made:now.ds, mark:[0,now.ua,now.ub,state.s.Ut], changed:true });
  state.T = [now.ta,now.tb];
  next.set("joined","on");
  next.set("edited",JSON.stringify(state));
  return next;
}

export const temperature = define({
  name:"temperature", title:"What is temperature?", tab:"Temperature", stats:true, gas:true,
  line:"Which way will heat flow? Join two bodies and see. More energy does not mean hotter.",
  params:{
    show:choice("Temperatures",[["shown","Shown"],["hidden","Hidden"]],"shown",
      { brings:value => value==="hidden" ? { joined:"off", guess:"no", probe:"off" } : { probe:"off" } }),
    link:choice("Link",[["copper","Copper"],["steel","Steel"],["glass","Glass"]],"copper",{ when:law }),
    probe:choice("Thermometer",[["a","In A"],["b","In B"],["off","Away"]],"off",{ when:p => law(p) && !known(p) }),
    ma:choice("A is made of",materials,"helium"),
    ta:kelvin("A starts at",600), na:amount("Amount of A",1),
    mb:choice("B is made of",materials,"argon"),
    tb:kelvin("B starts at",300), nb:amount("Amount of B",2),
    how:choice("Heat worked out by",[["law","Heat-flow law"],["atoms","Moving atoms"]],"law",{ off:p => !monatomic(p) }),
    dim:choice("Space",[["3","3D"],["2","2D"]],"3"),
    // What three of the plots show. They change nothing in the bodies.
    packet:choice("Packet",[["5","5 zJ"],["10","10 zJ"],["20","20 zJ"]],"10",{ when:(p,plot) => plot==="packet" && known(p), look:true }),
    pass:choice("The packet goes",[["none","To either"],["ab","A to B"],["ba","B to A"]],"none",{ when:(p,plot) => plot==="packet" && known(p), look:true }),
    one:choice("Atom to follow",[["a","In A"],["b","In B"],["wall","In the wall"]],"a",{ when:(p,plot) => plot==="one" && micro(p) && known(p), look:true }),
    hits:choice("Hits added up",[["1","1"],["10","10"],["100","100"],["1000","1000"]],"1",{ when:(p,plot) => plot==="back" && monatomic(p) && known(p), look:true }),
    // These two are buttons under the picture.
    joined:choice("Connection",[["off","Apart"],["on","Joined"]],"off",{ when:never }),
    guess:choice("Your guess",[["no","None"],...Object.entries(guesses)],"no",{ when:never, look:true }),
  },
  clock:{ ...clock, pace:() => 1, unit:"seconds", smooth:true },
  simulate:heatFlow, changes:["joined","link","probe","show"],
  solid:p => p.dim==="3",
  paces:{
    of:p => micro(p) ? "atoms" : "law",
    law:{ now:1, choices:[.5,1,2,10], names:["½×","1×","2×","10×"], least:.1, most:20, says:x => x===1 ? "Real time with the copper link. Slower links play as a time-lapse" : `${x} times as fast` },
    atoms:{ now:1, choices:[.25,.5,1,2], names:["¼×","½×","1×","2×"], least:.05, most:4, says:x => x===1 ? "The usual slow motion" : `${x} times the usual slow motion` },
  },
  plots:Object.keys(names), plotLabels:Object.values(names), stageLabel:"Bodies",
  pictures:{ stage:contactStage, chart:contactChart },
  resultTitle:"Heat and entropy",
  info:heatInfo, helps:true,
  // What the large buttons offer, and what each one sets.
  moves(f) {
    if (!hiddenAway(f)) return [f.joined ? ["apart","Take apart"] : ["join","Connect"],...(f.plot==="one" && !f.small ? [["atoms","Use moving atoms"]] : [])];
    if (f.joined) return [["reveal","Show temperatures"]];
    const left = ["a","b"].filter(k => f[k].seen===null && !f.small);
    return left.length ? left.map(k => ["probe-"+k,"Measure "+k.toUpperCase()]) : Object.entries(guesses).map(([k,words]) => ["guess-"+k,words]);
  },
  act:(key, p) => ({ atoms:{ how:"atoms", ...(p && !monatomic(p) && gases) }, join:{ joined:"on" }, apart:{ joined:"off", guess:"no" }, reveal:{ show:"shown" } })[key]
    ?? (key.startsWith("probe-") ? { probe:key.slice(6) } : key.startsWith("guess-") ? { joined:"on", guess:key.slice(6) } : null),
  // Tools to hold to a body, and a pulse that turns magnets over.
  hold:{ tools:Object.entries(tools).map(([key,{ name }]) => [key,name]), at:under, spots,
    more:p => [p.ma,p.mb].flatMap((key,side) => isSpins(key) && known(p) ? [["pulse-"+"ab"[side],"Turn over magnets "+"AB"[side],{ pulse:side }]] : []) },
  // A press in the picture: the link opens and closes, and the thermometer, there while the temperatures are hidden, can be carried.
  grab:{ ".probe":(x,y) => ({ probe:bodyAt(x,y) }), ".link":p => ({ joined:p.joined==="on" ? "off" : "on", guess:"no" }) },
  hint:f => f.joined || f.changed || f.params.show==="hidden" ? "" : "Press Connect to let heat flow, or hold the blowtorch to a gas.",
  // New bodies are apart and not yet measured.
  fresh:p => p.show==="hidden" ? { joined:"off", guess:"no", probe:"off" } : { joined:"off", guess:"no" },
  again:p => p.show==="hidden" ? "New pair" : micro(p) ? "New sample" : "Start again",
  presets:[["Equal energy",pairs.energy],["Equal temperature",pairs.same],["Hotter argon",pairs.argon],["Tiny magnets",pairs.magnets]],
  presetAlso:{ joined:"off", guess:"no", show:"shown", probe:"off" },
  opening,
  // On a slide the bodies are joined, and `time` is the part of the heat unless it says how they are joined.
  slide(params, time) {
    if (!old(k => k in params)) return { params, time };
    const p = { ...Object.fromEntries(["dim","na","nb"].map(k => [k,+(params[k] ?? temperature.params[k].value)])) };
    return { params:{ ...params, joined:"on" }, time:time===null ? null : wait(p,Math.min(1,Math.max(0,time))) };
  },
  tryIt:"Choose Equal energy and say which gas will warm up. Then set the temperatures to Hidden and find out with the thermometer. Then press Tiny magnets, turn them over, and connect: which body is hotter now?",
  credit:'<p>See heat pass from atom to atom under <b>Moving atoms</b>. Related labs: <a href="#mixing">Mixing</a> for entropy without heat, <a href="#first-law">First law</a> for heat and work, and <a href="#entropy">Entropy</a> for counting states.</p>',
  get guide() { return heatGuide(3); },
  guideFor:p => heatGuide(+p.dim),
});
