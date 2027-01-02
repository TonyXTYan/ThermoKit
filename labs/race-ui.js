// The words beside the engine race.
import { engineNames } from "../js/race.js";

const pct = x => (100*x).toFixed(1)+"%", fixed = (x,digits = 1) => x.toFixed(digits).replace("-","−");
const grams = it => !it.runs ? "—" : it.mass<100 ? fixed(it.mass,2)+" g" : fixed(it.mass,0)+" g";
export const tuned = path => path.entrants.find(it => it.id===path.settings.pick);

export function raceMath({ path }) {
  const it = tuned(path);
  return { equation:"<var>W</var> ≤ <var>Q</var>(1 − <var>T꜀</var>/<var>Tₕ</var>)",
    readings:[["Tₕ","Hot side",fixed(path.hot,0),"K"],["T꜀","Cold side",fixed(path.cold,0),"K"],["Q","Heat each",fixed(path.heat,0),"J"],["W",engineNames[it.id],fixed(it.work),"J"],["Wₘ","Carnot limit",fixed(path.most),"J"]],
    substitution:`<span>${fixed(it.work)} ≤ ${fixed(path.heat,0)} × ${fixed(path.limit,3)}</span> <strong>≈ ${fixed(path.most)} J</strong>` };
}
export function raceBalance({ path }, row) {
  const it = tuned(path);
  return { heading:engineNames[it.id], law:"Q = W + Q꜀", detail:row("Hottest inside",fixed(it.top,0)+" K"),
    rows:row("Work",fixed(it.work)+" J")+row("Waste heat",fixed(it.waste)+" J")+row("Work lost to entropy",fixed(it.lost)+" J")+row(it.id==="rankine" ? "Steam it needs" : "Air it needs",grams(it)),
    note:it.runs ? "Every engine gets 1000 J. One that needs more air for it has to be larger." : "Squeezing alone makes the air as hot as the hot side, or takes all the work. This engine cannot run." };
}
export function raceSummary(path) {
  const order = [...path.entrants].sort((a,b) => b.work-a.work);
  return `<h2>The race</h2><table><thead><tr><th>Engine</th><th>Efficiency</th><th>Of the limit</th><th>Gas</th></tr></thead><tbody>${order.map(it => `<tr class="${it.id===path.settings.pick ? "active" : ""}"><td>${engineNames[it.id]}</td><td>${it.runs ? pct(it.efficiency) : "Stalled"}</td><td>${Math.round(100*it.efficiency/path.limit)}%</td><td>${grams(it)}</td></tr>`).join("")}</tbody></table>
    <p>${path.entrants.find(it => it.id==="rankine").top<path.hot-1 ? `The steam gets no hotter than ${fixed(path.entrants.find(it => it.id==="rankine").top,0)} K here, as far as this lab's steam tables go. Real boilers stop near 900 K, because of their steel.` : "The steam gets as hot as the hot side."}</p>`;
}
export const racePrompts = ({ quality }) => ({
  sweep:quality===100 ? "Otto and Brayton stay level, because only how hard they squeeze counts. Which engines gain from a hotter flame, and which one loses?"
    : "With losses a hotter flame helps Otto and Brayton too: each kilogram takes more heat, while the loss from squeezing it stays the same. At 100% machine quality they stay level.",
  size:"Follow one curve. Close to the limit, each kilogram does less work, so the engine has to be larger. Where would you build it?",
});
export const raceCaption = (path, t) => { const names = path.entrants.filter(it => it.work>path.best.work-.5).map(it => engineNames[it.id]).join(" and ");
  return t<1 ? "1000 J of heat for each engine" : t<2 ? "The weights rise at the same rate" : t<3 ? `${names} wins · the waste heat leaves` : "The gaps are work that was lost"; };

const help = {
  hot:() => "The temperature of the flame or the hot gas. The Carnot limit is 1 − T꜀/Tₕ, so a hotter flame raises it for every engine. Whether an engine can use that depends on its cycle.",
  cold:() => "The temperature where the waste heat goes, like a river or the air outside.",
  quality:() => "How well pistons, compressors and turbines do their work. At 100% they waste nothing. At 85% each one gives 85% of the work that it could, and squeezing takes more by the same share. Engines that squeeze hard suffer most.",
  pick:() => "The engine whose own setting you change below. It is the coloured one in the picture, and you can press an engine there too.",
  regenerator:() => "How much of the heat in the hot air the Stirling engine catches and uses again. At 100% it reaches the Carnot limit.",
  compression:() => "How many times smaller the air gets before the heat goes in. More gives a better efficiency, until squeezing makes the air as hot as the flame and no heat can go in.",
  squeeze:() => "How many times smaller the air gets before the fuel burns. A Diesel engine squeezes only air, so it has no knock and can go further than a petrol engine.",
  pressure:() => "How many times the compressor raises the pressure. More gives a better efficiency, but the air also takes less heat, so each kilogram does less.",
  boiler:() => "The temperature at which the water boils, which sets the pressure. Most of the heat goes in there, so a hotter boiler gives a better efficiency.",
};
export const explainRace = key => help[key]?.() ?? "";
export const raceGuide = `<h3>A fair race</h3>
  <p>Every engine gets 1000 J of heat from the same hot side and leaves its waste at the same cold side. Each one winds up a weight with its work. A weight that reached the dashed line would mean a perfect engine: no engine between these two temperatures can do more work than Q(1 − T꜀/Tₕ).</p>
  <h3>Why they fall short</h3>
  <p>A perfect engine takes in all its heat at the hot temperature and gives all its waste at the cold one. Otto, Diesel, Brayton and Rankine engines take in much of their heat while their gas is cooler than the flame. Heat that falls from hot to cooler makes entropy, and each bit of entropy S costs the work T꜀S. The regenerator of the Stirling engine lends heat from one stroke to another, so a perfect one reaches the limit.</p>
  <h3>Efficient or small?</h3>
  <p>Squeeze the air of the Otto engine harder and its efficiency rises towards the limit. But hot squeezed air takes in less heat, so 1000 J needs more air and a larger engine. At the limit it takes none at all. The Size plot shows this for every engine.</p>
  <h3>The model</h3>
  <p>Stirling, Otto, Diesel and Brayton use 1 kg of ideal air with cᵥ = 0.7175 kJ/(kg·K) and γ = 1.4, and the textbook cycles. The Stirling engine expands its air threefold. Rankine uses this site's steam tables, with at most 200 K of superheat. Machine quality e gives the turbines and expanding pistons e times their ideal work, and the squeezing takes 1/e times its ideal work. For Rankine it applies to the turbine. Friction, leaks, burning and the time that heat needs are left out. Playback has no physical time scale.</p>`;
