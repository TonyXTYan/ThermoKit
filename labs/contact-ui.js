// The words and the numbers of the Temperature lab.
import { equations } from "./contact-tex.js";
import { pair, small } from "./contact-values.js";
import { tone, named, describe, flowText } from "./contact.js";
import { legends, hiddenAway } from "./contact-plot.js";
import { substances, isGas, capacity } from "../js/bodies.js";
import { links, thermometer, settling, conductance, monatomic, perMole } from "../js/heat-flow.js";

const fixed = (x, digits=1) => (+x.toFixed(digits)).toFixed(digits).replace("-","−");
const sign = (x, digits) => (x>0 && +x.toFixed(digits) ? "+" : "")+fixed(x,digits);
/** A length of time in the unit that suits it. */
const short = x => fixed(x).replace(/\.0$/,"");
export const spell = s => s<100 ? short(s)+" s" : s<7200 ? short(s/60)+" min" : short(s/3600)+" h";

// What a visitor thinks will happen, before the link goes in.
export const guesses = { ab:"A warms B", none:"Nothing flows", ba:"B warms A" };
const truth = f => Math.abs(f.a.start-f.b.start)<.5 ? "none" : f.a.start>f.b.start ? "ab" : "ba";
export const verdict = f => {
  const { guess } = f.params;
  if (!Object.hasOwn(guesses,guess)) return "";
  return (guess===truth(f) ? "Right. " : "Not this time. ")+({ ab:"A was hotter, so heat flows to B", none:"Both had one temperature, so nothing flows", ba:"B was hotter, so heat flows to A" })[truth(f)];
};
function caption(f) {
  const { joined, small:tiny, params } = f;
  if (hiddenAway(f)) {
    if (joined) return verdict(f) || "Joined. Show the temperatures to see what happened";
    const left = ["a","b"].filter(k => f[k].seen===null);
    return left.length===2 ? "Measure both bodies. Will heat flow between them?" : left.length ? `Now measure ${left[0].toUpperCase()}` : "Will heat flow when you join them?";
  }
  if (params.guess!=="no" && joined) return verdict(f);
  if (tiny) return joined ? "Each atom of the wall passes energy on to the next" : "The wall is held still, so nothing gets through";
  const lapse = f.lapse>1 ? `Time-lapse: each second shows ${spell(f.lapse)}` : "";
  return !joined ? lapse || "Apart. Press Connect, or click the link" : f.still ? "One temperature, so no net heat flows" : lapse || `Heat flows from ${f.flow>0 ? "A to B" : "B to A"}`;
}

const whole = s => s.replace(/<[^>]*>/g,"");
export function heatInfo(f, plot) {
  const { a, b, small:tiny, joined, params } = f, hide = hiddenAway(f), d = f.dims, q = "?";
  const [ta,tb] = hide ? [q,q] : pair(a.T,b.T), flowing = joined && !tiny;
  const Cs = [a,b].map(s => s.n*capacity(s.key,s.T,d)), G = conductance(f.link), tau = settling(G,...Cs), exact = monatomic(params) && f.probe.at==="off";
  const rest = tiny ? f.total-a.U-b.U : 0;
  const variables = [["T<sub>A</sub>",whole(substances[a.key].name),hide ? q : ta+" K"],["T<sub>B</sub>",substances[b.key].name,hide ? q : tb+" K"],
    tiny ? ["E","Everything",hide ? q : fixed(f.total/1000,2)+" kJ"] : ["P","A → B",hide ? q : joined ? fixed(f.flow,Math.abs(f.flow)<10 ? 2 : 0)+" J/s" : "0 J/s"],
    ["Q",tiny ? "Out of A" : "A → B so far",hide ? q : fixed(f.q/1000,2)+" kJ"],tiny ? ["U","In the wall",hide ? q : fixed(rest/1000,2)+" kJ"] : ["ΔS","Made",hide ? q : small(f.made,2)+" J/K"]];
  const [sa,sb] = pair(1000/a.T,1000/b.T,2), ke = T => fixed(d/2*1.380649e-2*T,2);
  const substitution = hide ? "<span>Hidden until measured</span><strong>? K</strong>" : {
    time:tiny ? "<span>Difference now</span><strong>"+fixed(Math.abs(a.T-b.T))+" K</strong>" : `<span>Difference ${fixed(Math.abs(a.T-b.T))} K</span><strong>${exact ? "falls" : "falls by about"} 63% in ${spell(tau)}</strong>`.replace("falls 63%","falls by 63%"),
    slope:`<span>Entropy gain per joule</span><strong>A ${sa} · B ${sb} mJ/K</strong>`,
    equilibrium:`<span>1/T<sub>B</sub> − 1/T<sub>A</sub></span><strong>${small(1000/b.T-1000/a.T,3)} mK⁻¹</strong>`,
    atoms:`<span>Mean energy of motion per particle</span><strong>A ${ke(a.T)} · B ${ke(b.T)} zJ</strong>`,
  }[plot];
  const kilo = (s, name) => [name,hide ? q : `${fixed(s.U/1000,2)} kJ (${sign(s.gained/1000,2)})`];
  const hand = a.hand+b.hand, rows = [
    kilo(a,"Energy of A"), kilo(b,"Energy of B"),
    ...(tiny ? [["In the wall and in collisions",hide ? q : fixed(rest/1000,2)+" kJ"]] : [["Entropy change of A",hide ? q : sign(a.dS,3)+" J/K"],["Entropy change of B",hide ? q : sign(b.dS,3)+" J/K"]]),
    ...(tiny ? [] : [["Both will meet at",hide ? q : f.eq ? fixed(f.eq)+" K" : "Not joined"]]),
    ...(tiny ? [] : [["Into the thermometer",hide ? q : sign(f.taken,0)+" J"]]),
    ["By your hand",sign(hand,0)+" J"],
  ];
  const model = tiny ? `${params.dim}D atoms that collide, ${perMole} for each mole. With so few, both temperatures keep wandering by a tenth or so, and only their averages over a long time agree. The wall holds energy too, and starts with its fair share.`
    : `Each body has one temperature throughout, and nothing is lost to the room. Energies count from absolute zero. ${[a,b].some(s => s.key==="copper") ? "Copper keeps its volume here, so its heat capacity is a few per cent below the one in tables. " : ""}${f.probe.at!=="off" ? `The thermometer holds ${thermometer.C} J/K, so it changes what it measures a little.` : ""}`;
  return {
    variables, substitution, rows, caption:caption(f), legend:legends(f,plot), note:model.trim(),
    equation:equations[(tiny && plot==="time" ? "micro" : plot)+d], description:describe(f),
  };
}

const materials = {
  helium:"Single atoms. They only fly about, so their heat capacity never changes.",
  argon:"Single atoms, ten times as heavy as helium. One mole holds as much energy as a mole of helium at the same temperature.",
  nitrogen:"Pairs of atoms that also tumble, and vibrate when hot. At the same temperature a mole holds more energy than helium does.",
  copper:"A solid block. Its atoms stay in place and swing, which takes about twice the energy of a gas of single atoms.",
};
export const heatHelp = {
  show:() => "<b>Hidden</b> gives you two bodies that nobody has measured. Put the thermometer into each, say which way heat will flow, and then join them.",
  link:p => `What joins the two bodies: a bar 5 mm long and 0.1 cm² across. <b>${links[p.link].name}</b> carries ${fixed(conductance(p.link),p.link==="copper" ? 2 : 4)} W for each kelvin of difference.${links[p.link].lapse>1 ? ` That is slow, so each second here shows ${spell(links[p.link].lapse)}.` : ""}`,
  probe:() => `A thermometer shows its own temperature. It starts at ${thermometer.start} K and takes about a second to become that of what it touches. You can also drag it in the picture.`,
  how:p => monatomic(p) ? "<b>Heat-flow law</b>: the flow is the difference in temperature times what the link carries. <b>Moving atoms</b>: no law for heat at all. Atoms hit a wall of atoms on springs, and the heat flow comes out of that." : "Moving atoms work with helium and argon only, whose particles are single atoms.",
  ma:p => materials[p.ma], mb:p => materials[p.mb],
  ta:() => "The temperature of A at the start. Moving it prepares both bodies again.", tb:() => "The temperature of B at the start. Moving it prepares both bodies again.",
  na:() => "How much of A there is. Twice as much takes twice the heat to warm by one kelvin.", nb:() => "How much of B there is. Twice as much takes twice the heat to warm by one kelvin.",
  dim:() => "In 2D the particles of a gas move in a plane, so a monatomic gas holds two thirds of the energy that it has in 3D. Copper becomes a flat crystal that swings in two directions.",
};
export const explainHeat = (key, p) => heatHelp[key]?.(p) ?? "";

const outside = (href, words) => `<a href="${href}">${words}</a>`;
export const heatGuide = d => `<h3>What is temperature?</h3>
  <p>Put two bodies in contact. If no net heat flows, they have the same temperature. If heat flows, it flows from the hotter one to the colder one, whatever they are made of and however much energy each one holds. A thermometer is a third body, small enough to change little. It is in equilibrium with one body, and if it then reads the same in another, those two are in equilibrium with each other. That is the zeroth law.</p>
  <p>Choose <b>Equal energy</b>: one mole of helium at 600 K and two moles of argon at 300 K hold the same energy. Say which will warm up, then press <b>Connect</b>. Under <b>Equal temperature</b> the energies differ and nothing happens. Set the temperatures to <b>Hidden</b> to find out with the thermometer alone.</p>
  <h3>Heat takes time</h3>${equations["time"+d]}
  <p>The link carries heat at a rate P that is proportional to the difference in temperature. G is its conductance, kA/L for a bar with conductivity k, cross-section A and length L. For constant heat capacities the difference falls exponentially, by 63% in each time τ = C<sub>A</sub>C<sub>B</sub>/((C<sub>A</sub> + C<sub>B</sub>)G). The dashed curves show what happens if you leave the bodies alone. Heat or cool one of them and the curves start again from there.</p>
  <p>The bar is 5 mm long with a cross-section of 0.1 cm². Copper conducts 401 W/(m K), stainless steel 14.9 and Pyrex glass 1.4, all at 300 K and taken as constant. Steel and glass are slow, so they play as a time-lapse. The heat that the bar itself stores is left out.</p>
  <h3>Temperature is the reciprocal of a slope</h3>${equations["slope"+d]}
  <p>The slope says how much entropy a body gains for each joule. At 300 K it is twice as steep as at 600 K. A joule that moves from hot to cold therefore takes away less entropy than it brings. <b>Slope</b> plots both per mole, counted from 300 K. The two tangents become parallel when the temperatures are equal. This definition does not mention atoms or a kind of body, so it holds for the copper block as well.</p>
  <h3>Why the flow stops</h3>${equations["equilibrium"+d]}
  <p><b>Equilibrium</b> shows every way to share out the energy that the two bodies have now. Heat moves the point up the curve. At the top, no exchange can make more entropy, and the temperatures are equal. The entropy made so far is the integral of P(1/T<sub>B</sub> − 1/T<sub>A</sub>) and is never negative. With the thermometer in a body, its own share is added.</p>
  <h3>Equal temperature, different speeds</h3>${equations["atoms"+d]}
  <p>At one temperature, the particles of every gas have the same mean energy of motion, so light ones are faster. The curves are the Maxwell distribution in ${d}D, and the marks are root mean square speeds. Nitrogen also stores energy in tumbling and, when hot, in vibration. The speed tells you nothing about that part.</p>
  <h3>Moving atoms</h3>${equations["micro"+d]}
  <p>Here no law for heat is put in. Both gases are made of atoms that bounce off each other and off a wall of atoms on springs. When you connect them, the wall is free to move and passes on energy with every hit. In a head-on collision the energy that changes hands is, on average, proportional to the difference in mean energy per atom, not in total energy. So both gases drift to the same mean energy per atom, which is the same temperature. With ${perMole} atoms for each mole the temperatures keep fluctuating. The atoms are larger than real ones and the wall is thin, so the rate is not that of a real gas.</p>
  <h3>What is left out</h3>
  <p>Each body is at one temperature throughout. Cells keep their size. Nitrogen has no rotational quantum effects, which matter only far below 100 K. Copper follows Debye's model with a Debye temperature of 343 K and a fixed volume, which gives 23.4 J/(mol K) at 298 K in 3D. Tables list about 24.4 at constant pressure.</p>
  <h3>Further reading</h3>
  <p>Daniel V. Schroeder, <i>An Introduction to Thermal Physics</i>, §1.1 on thermal equilibrium, §1.7 on conduction and §3.1 on temperature. OpenStax has the ${outside("https://openstax.org/books/university-physics-volume-2/pages/1-1-temperature-and-thermal-equilibrium","zeroth law")} and ${outside("https://openstax.org/books/university-physics-volume-2/pages/1-6-mechanisms-of-heat-transfer","conduction")}. Molar masses are those of the NIST Chemistry WebBook for ${outside("https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440597","helium")} and ${outside("https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440371","argon")}.</p>`;
