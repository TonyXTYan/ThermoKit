// The words and the numbers of the Temperature lab.
import { equations } from "./contact-tex.js";
import { pair, small, kelvins } from "./contact-values.js";
import { packetFactors, watched, hits, times, chance } from "./contact-stats.js";
import { gain, boltzmann } from "../js/chances.js";
import { tone, named, describe, flowText } from "./contact.js";
import { legends, hiddenAway } from "./contact-plot.js";
import { substances, isGas, isSpins, capacity } from "../js/bodies.js";
import { links, thermometer, settling, conductance, monatomic, perMole, tools, sublimation } from "../js/heat-flow.js";

const fixed = (x, digits=1) => (+x.toFixed(digits)).toFixed(digits).replace("-","−");
const sign = (x, digits) => (x>0 && +x.toFixed(digits) ? "+" : "")+fixed(x,digits);
/** A length of time in the unit that suits it. */
const short = x => fixed(x).replace(/\.0$/,"");
export const spell = s => s<100 ? short(s)+" s" : s<7200 ? short(s/60)+" min" : short(s/3600)+" h";

// What a visitor thinks will happen, before the link goes in.
export const guesses = { ab:"A warms B", none:"Nothing flows", ba:"B warms A" };
// They count as equal within half a kelvin at 300 K. The hotter one has the smaller 1/T.
const truth = ({ a, b }) => Math.abs(a-b)<.5*((a+b)/2)**2 ? "none" : a<b ? "ab" : "ba";
export const verdict = f => {
  const { guess } = f.params;
  if (!Object.hasOwn(guesses,guess)) return "";
  const found = truth(f.met);
  // The thermometer takes a little heat, so two equal bodies are no longer quite equal.
  if (guess==="none" && found!=="none" && f.met.even) return "Right. Equal, but for what the thermometer took";
  return (guess===found ? "Right. " : "Not this time. ")+({ ab:"A was hotter, so heat flows to B", none:"Both had one temperature, so nothing flows", ba:"B was hotter, so heat flows to A" })[found];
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

// The line of numbers under the equation, for the plots on chances.
function chances(f, plot) {
  if (plot==="packet") {
    const { size, both } = packetFactors(f);
    return { packet:both===null ? `<span>For ${size} zJ</span><strong>A × ${times(gain(size,f.a.T))} · B × ${times(gain(size,f.b.T))}</strong>` : `<span>Both bodies together</span><strong>× ${times(both)}</strong>` };
  }
  if (plot==="one") { const T = f.small ? watched(f).T : NaN; return { one:`<span>Its mean energy so far</span><strong>${Number.isFinite(T) ? `${fixed(boltzmann*T,2)} zJ, so ${T.toFixed(0)} K` : "–"}</strong>` }; }
  if (plot==="back") { const h = hits(f); return { back:`<span>To the hotter gas</span><strong>${!h ? "–" : h.even ? "Neither is hotter" : `${chance(h.chance)}, seen ${h.seen ? chance(h.seen) : "none"} in ${h.heats.length}`}</strong>` }; }
  return {};
}
const whole = s => s.replace(/<[^>]*>/g,"");
export function heatInfo(f, plot) {
  const { a, b, small:tiny, joined, params } = f, hide = hiddenAway(f), d = f.dims, q = "?";
  const spins = [a,b].some(s => isSpins(s.key)), [ta,tb] = hide ? [q,q] : spins ? [kelvins(a.T),kelvins(b.T)] : pair(a.T,b.T), flowing = joined && !tiny;
  const Cs = [a,b].map(s => s.n*capacity(s.key,s.T,d)), G = conductance(f.link), tau = settling(G,...Cs), exact = monatomic(params) && f.probe.at==="off";
  const rest = tiny ? f.total-a.U-b.U : 0;
  const variables = [["T<sub>A</sub>",whole(substances[a.key].name),hide ? q : ta+" K"],["T<sub>B</sub>",substances[b.key].name,hide ? q : tb+" K"],
    tiny ? ["E","Everything",hide ? q : fixed(f.total/1000,2)+" kJ"] : ["P","A → B",hide ? q : joined ? fixed(f.flow,Math.abs(f.flow)<10 ? 2 : 0)+" J/s" : "0 J/s"],
    ["Q",tiny ? "Out of A" : "A → B so far",hide ? q : fixed(f.q/1000,2)+" kJ"],tiny ? ["U","In the wall",hide ? q : fixed(rest/1000,2)+" kJ"] : ["ΔS","Made",hide ? q : small(f.made,2)+" J/K"]];
  const [sa,sb] = pair(1000/a.T,1000/b.T,2), ke = s => isSpins(s.key) ? "–" : fixed(d/2*boltzmann*s.T,2);
  const substitution = hide ? "<span>Hidden until measured</span><strong>? K</strong>" : {
    time:tiny ? "<span>Difference now</span><strong>"+fixed(Math.abs(a.T-b.T))+" K</strong>" : spins ? `<span>1/T<sub>B</sub> − 1/T<sub>A</sub></span><strong>${small(1000/b.T-1000/a.T,3)} mK⁻¹</strong>` : `<span>Difference ${fixed(Math.abs(a.T-b.T))} K</span><strong>${exact ? "falls" : "falls by about"} 63% in ${spell(tau)}</strong>`.replace("falls 63%","falls by 63%"),
    slope:`<span>Entropy gain per joule</span><strong>A ${sa} · B ${sb} mJ/K</strong>`,
    equilibrium:`<span>1/T<sub>B</sub> − 1/T<sub>A</sub></span><strong>${small(1000/b.T-1000/a.T,3)} mK⁻¹</strong>`,
    atoms:`<span>Mean energy of motion per particle</span><strong>A ${ke(a)} · B ${ke(b)} zJ</strong>`,
    ...chances(f,plot),
  }[plot];
  const kilo = (s, name) => [name,hide ? q : `${fixed(s.U/1000,2)} kJ (${sign(s.gained/1000,2)})`];
  const hand = a.hand+b.hand, rows = [
    kilo(a,"Energy of A"), kilo(b,"Energy of B"),
    ...(tiny ? [["In the wall and in collisions",hide ? q : fixed(rest/1000,2)+" kJ"]] : [["Entropy change of A",hide ? q : sign(a.dS,3)+" J/K"],["Entropy change of B",hide ? q : sign(b.dS,3)+" J/K"]]),
    ...(tiny ? [] : [["Both will meet at",hide ? q : f.eq ? kelvins(f.eq)+" K" : "Not joined"]]),
    ...(tiny || !hide && Math.abs(f.taken)<.5 ? [] : [["Into the thermometer",hide ? q : sign(f.taken,0)+" J"]]),
    ["By your hand",hide && hand ? q : sign(hand,0)+" J"],
    ...(f.gone>0 ? [["Dry ice turned to gas",hide ? q : fixed(f.gone,f.gone<10 ? 2 : 1)+" g"]] : []),
    ...(f.pulsed ? [["Work of the pulses",sign(f.pulsed/1000,2)+" kJ"]] : []),
  ];
  const model = tiny ? `${params.dim}D atoms that collide, ${perMole} for each mole. With so few, both temperatures keep wandering by a tenth or so, and only their averages over a long time agree. The wall holds energy too, and starts with its fair share.`
    : `Each body has one temperature throughout, and nothing is lost to the room. Energies count from absolute zero. ${[a,b].some(s => s.key==="copper") ? "Copper keeps its volume here, so its heat capacity is a few per cent below the one in tables. " : ""}${spins ? `The spins are a two-state paramagnet with a made-up gap of ${(substances.magnets.gap*boltzmann).toFixed(1)} zJ. The picture follows ${perMole} of them for each mole, so their number wanders about the average. ` : ""}${f.probe.at!=="off" ? `The thermometer holds ${thermometer.C} J/K, so it changes what it measures a little.` : ""}`;
  return {
    variables, substitution, rows, caption:caption(f), legend:legends(f,plot), note:model.trim(),
    equation:equations[(tiny && plot==="time" ? "micro" : spins && plot==="time" ? "magnets" : plot)+d], description:describe(f),
  };
}

const materials = {
  helium:"Single atoms. They only fly about, so their heat capacity never changes.",
  argon:"Single atoms, ten times as heavy as helium. One mole holds as much energy as a mole of helium at the same temperature.",
  nitrogen:"Pairs of atoms that also tumble, and vibrate when hot. At the same temperature a mole holds more energy than helium does.",
  magnets:"A two-state paramagnet: spins in a field that do not notice each other. Each points up, or down at a cost in energy, and heat makes them flip. Once more than half point down, more energy means fewer arrangements, and the temperature is negative.",
  copper:"A solid block. Its atoms stay in place and swing, which takes about twice the energy of a gas of single atoms.",
};
export const heatHelp = {
  show:() => "<b>Hidden</b> gives you two bodies that nobody has measured. Put the thermometer into each, say which way heat will flow, and then join them.",
  link:p => `What joins the two bodies: a bar 5 mm long and 0.1 cm² across. <b>${links[p.link].name}</b> carries ${fixed(conductance(p.link),p.link==="copper" ? 2 : 4)} W for each kelvin of difference.${links[p.link].lapse>1 ? ` That is slow, so each second here shows ${spell(links[p.link].lapse)}.` : ""}`,
  probe:() => `A thermometer shows its own temperature. It starts at ${thermometer.start} K and takes about a second to become that of what it touches. You can also drag it in the picture.`,
  how:p => monatomic(p) ? "<b>Heat-flow law</b>: the flow is the difference in temperature times what the link carries. <b>Moving atoms</b>: no law for heat at all. Atoms hit a wall of atoms on springs, and the heat flow comes out of that." : "Moving atoms work with helium and argon only, whose particles are single atoms.",
  packet:() => "How much energy is handed over at once. One zJ is 10⁻²¹ J, about what an atom has.",
  pass:() => "<b>To either</b> shows what the packet would do for each body by itself. The other two take it from one body and give it to the other.",
  one:() => "Follow one atom, which is ringed in the picture. The plot shows how often it has had each energy over the last 40 s or so.",
  hits:() => "How many hits between an atom of A and one of B are added up. One hit often carries energy the wrong way. Many together almost never do.",
  torch:() => `Pick up a blowtorch, then press and hold it on A or B. Its flame is at ${tools.torch.T} K here. From the keyboard, hold A or B. Esc puts it down.`,
  ice:() => `Pick up dry ice, then press and hold it on A or B. It is at ${tools.ice.T} K and turns into gas as it takes heat, so it cools nothing below that. From the keyboard, hold A or B. Esc puts it down.`,
  "pulse-a":() => "A radio pulse flips every spin of A. If A was cold, most of them then point down, against the field. This is work, not heat.",
  "pulse-b":() => "A radio pulse flips every spin of B. If B was cold, most of them then point down, against the field. This is work, not heat.",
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
  <p><b>Equilibrium</b> shows every way to share out the energy that the two bodies have now. Heat moves the point up the curve. At the top, no exchange can make more entropy, and the temperatures are equal. The entropy made so far is the integral of P(1/T<sub>B</sub> − 1/T<sub>A</sub>) and is never negative.</p>
  <h3>Equal temperature, different speeds</h3>${equations["atoms"+d]}
  <p>At one temperature, the particles of every gas have the same mean energy of motion, so light ones are faster. The curves are the Maxwell distribution in ${d}D, and the marks are root mean square speeds. Nitrogen also stores energy in tumbling and, when hot, in vibration. The speed tells you nothing about that part.</p>
  <h3>A torch and dry ice</h3>
  <p>Hold either one to a body. The heat is G times the difference between its own temperature and that of the body. The torch is at ${tools.torch.T} K with G = ${tools.torch.G} W/K, which is about 1.5 kW on a gas at 300 K, and it stops at 1000 K. Dry ice is at ${tools.ice.T} K with G = ${tools.ice.G} W/K, so it even warms what is colder than that. Every ${sublimation} J turn one gram of it into gas. The two values of G are chosen and not measured. While the lab plays as a time-lapse, the tools still work at the pace of your hand. With moving atoms, only those near the tip are touched. Each then gets, now and then, a new random speed for the temperature of the tool.</p>
  <h3>Who wants the energy more?</h3>${equations["packet"+d]}
  <p>Ω is the number of ways to arrange the atoms of a body and their energies. A little more energy ε always multiplies it by the same kind of factor, and temperature is what sets that factor. At 300 K a packet of 10 zJ makes it 11.2 times as large, and at 600 K only 3.3 times. Move the packet from 600 K to 300 K and the two bodies together have 3.3 times as many arrangements as before. Every arrangement is equally likely, so that is the way the energy goes. At equal temperatures the packet changes nothing.</p>
  <h3>One atom is a thermometer</h3>${equations["one"+d]}
  <p>An atom keeps trading energy with everything around it. An energy K costs its surroundings K, which then have e<sup>−K/k<sub>B</sub>T</sup> times as many arrangements. So the atom has high energies exponentially less often, and the slope on a log plot is −1/k<sub>B</sub>T. K here is its motion in one plane, whose mean is k<sub>B</sub>T. The plot keeps about the last 40 s, and in that time the atom has only some fifteen independent energies. So its average is often off by a fifth or a quarter.</p>
  <h3>Heat that runs backwards</h3>${equations["back"+d]}
  <p>Take an atom of A and one of B at random and let them meet head on. Helium at 600 K gives energy to argon at 300 K in only 60% of such hits. In the other 40% the hotter gas gains. Add up ten hits and 19% still go backwards, for a hundred 0.22%, and for a thousand about 1 in 10¹⁹. A mole has some 10²³ atoms. The formula compares a heat Q with the same heat the other way, and holds for single hits as well as for their sums.</p>
  <h3>Hotter than infinity</h3>${equations["magnets"+d]}
  <p>The spins are a two-state paramagnet. Each points up along a field or down against it, without noticing the others, and p is the share that points down. They keep flipping, as each trades energy with the rest of the crystal, whose total stays the same. The temperature fixes how long a spin spends down compared with up: e<sup>−Θ/T</sup> times as long. Put energy in and the temperature rises until half of them point down, where it is infinite. No torch gets past that, because heat would have to come from something hotter. A radio pulse does: it flips every spin, so a share p becomes 1 − p. Now more energy means fewer arrangements. The slope of the entropy is negative, and so is the temperature. Such a body gives energy to everything that has a positive temperature, even to a gas at 1000 K. In order of heat, temperatures go 100 K, 1000 K, ∞, −1000 K, −100 K. Purcell and Pound reached such temperatures in 1951 with the nuclei of a crystal, by reversing the field faster than they could follow.</p>
  <p>The gap here is made up, with Θ = ${substances.magnets.gap} K. The picture follows ${perMole} spins for each mole. About once a second each forgets which way it pointed, and is then down with the chance p = 1/(e<sup>Θ/T</sup> + 1). That pace is chosen so that you can watch. Temperature alone does not say how fast spins flip. The energy and the temperature are those of the whole mole, which does not wander. With them in contact, the flow follows the difference in 1/T with T₀ = 300 K. Between 300 K and a little more this is the usual law.</p>
  <h3>Moving atoms</h3>${equations["micro"+d]}
  <p>Here no law for heat is put in. Both gases are made of atoms that bounce off each other and off a wall of atoms on springs. When you connect them, the wall is free to move and passes on energy with every hit. In a head-on collision the energy that changes hands is, on average, proportional to the difference in mean energy per atom, not in total energy. So both gases drift to the same mean energy per atom, which is the same temperature. With ${perMole} atoms for each mole the temperatures keep fluctuating. The atoms are larger than real ones and the wall is thin, so the rate is not that of a real gas.</p>
  <h3>What is left out</h3>
  <p>Each body is at one temperature throughout. Cells keep their size. Nitrogen has no rotational quantum effects, which matter only far below 100 K. Copper follows Debye's model with a Debye temperature of 343 K and a fixed volume, which gives 23.4 J/(mol K) at 298 K in 3D. Tables list about 24.4 at constant pressure.</p>
  <h3>Further reading</h3>
  <p>Daniel V. Schroeder, <i>An Introduction to Thermal Physics</i>, §1.1 on thermal equilibrium, §1.7 on conduction and §3.1 on temperature. OpenStax has the ${outside("https://openstax.org/books/university-physics-volume-2/pages/1-1-temperature-and-thermal-equilibrium","zeroth law")} and ${outside("https://openstax.org/books/university-physics-volume-2/pages/1-6-mechanisms-of-heat-transfer","conduction")}. Molar masses are those of the NIST Chemistry WebBook for ${outside("https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440597","helium")} and ${outside("https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440371","argon")}.</p>`;
