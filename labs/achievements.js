// What a player has done with the real Stirling engines. The page remembers it on this
// device and sends it nowhere.
import { roundTime } from "./challenge.js";

const drives = ["syringes","pancake","gamma"];
// `got` looks at the engine now. A secret one does not say how until it is found.
export const feats = [
  { id:"runs", name:"It runs", how:"Get an engine to a steady speed.", got:s => s.steady },
  { id:"heat", name:"Look, no hands", how:"Start an engine with heat alone, without a kick.", got:s => s.steady && !s.flicked },
  { id:"set", name:"Full set", how:"Run all three engines.", got:(s,has) => drives.every(drive => has.ran[drive]) },
  { id:"cup", name:"Coffee break", how:"Run the pancake with its hot plate at 330 K or less.", got:s => s.steady && s.drive==="pancake" && s.hot<=330 },
  { id:"slow", name:"Slow motion", how:"Keep a steady speed below 60 rpm.", got:s => s.steady && s.mean<60 },
  { id:"fast", name:"Hold on to your hat", how:"Spin a wheel at 3000 rpm.", got:s => s.rpm>=3000 },
  { id:"mirror", name:"Through the looking glass", how:"Run an engine backwards, with its second side hot.", got:s => s.steady && s.swapped },
  { id:"tug", name:"Tug of war", how:"Keep an engine turning for 5 seconds with the brake on.", got:(s,has,held) => held.brake>=5 },
  { id:"edge", name:"Living on the edge", how:"Run for 10 seconds within 25 K of breaking, and do not break.", got:(s,has,held) => held.edge>=10 },
  { id:"pad", name:"Brake failure", how:"Build an engine so fast that it cracks the brake pad.", got:s => s.cracked },
  { id:"bulb", name:"Lights out", how:"Melt the light bulb. Nearly every setting has to be at its best.", got:s => s.melted },
  { id:"hot", name:"Too hot to handle", how:"Break the hot side.", got:s => s.broken.includes("hot") },
  { id:"cold", name:"Cold snap", how:"Break the cold side.", got:s => s.broken.includes("cold") },
  { id:"both", name:"Butterfingers", how:"Break both sides of one engine.", got:s => s.broken.length>1 },
  { id:"stars", name:"Star engineer", how:`Earn three stars in the ${roundTime} second challenge.`, got:s => s.stars>=3 },
  { id:"equal", name:"Nice try", how:"Kick an engine with both sides at one temperature. No difference, no work.", secret:true, got:s => s.flicked && s.hot-s.cold<1 },
  { id:"ice", name:"Runs on ice", how:"Keep an engine going with its hot side no warmer than a cool room, 295 K.", secret:true, got:s => s.steady && s.hot<=295 },
];
const best = { rpm:["Fastest wheel",x => Math.round(x)+" rpm"], efficiency:["Highest efficiency",x => (100*x).toFixed(2)+"%"], power:["Most electric power",x => x<.1 ? (1e3*x).toFixed(1)+" mW" : x<1000 ? x.toFixed(1)+" W" : (x/1e3).toFixed(2)+" kW"] };
const engines = { syringes:"Syringes", pancake:"Pancake", gamma:"Gamma crank" };

export class Records {
  constructor(text = "") {
    Object.assign(this,{ best:{}, ran:{}, done:{}, held:{ brake:0, edge:0 } });
    // Anything can be in the store of a browser, so take only what makes sense.
    let was = null;
    try { was = JSON.parse(text); } catch { /* Nothing yet. */ }
    for (const key of Object.keys(best)) { const it = was?.best?.[key]; if (Number.isFinite(it?.value) && it.value>0 && Object.hasOwn(engines,it.drive)) this.best[key] = { value:it.value, drive:it.drive }; }
    for (const drive of drives) if (was?.ran?.[drive]===true) this.ran[drive] = true;
    for (const { id } of feats) if (was?.done?.[id]===true) this.done[id] = true;
  }
  get text() { return JSON.stringify({ best:this.best, ran:this.ran, done:this.done }); }
  get count() { return Object.keys(this.done).length; }
  // `s` is the engine now and `by` the seconds since the last look. Returns the new feats.
  update(s, by) {
    const turning = s.rpm>20 && !s.broken.length;
    this.held.brake = s.braked && turning ? this.held.brake+by : 0;
    this.held.edge = s.edge && turning ? this.held.edge+by : 0;
    const top = (key,value) => { if (value>0 && value>(this.best[key]?.value ?? 0)) this.best[key] = { value, drive:s.drive }; };
    top("rpm",s.rpm);
    if (s.steady) { top("efficiency",s.efficiency); top("power",s.power); this.ran[s.drive] = true; }
    const fresh = feats.filter(feat => !this.done[feat.id] && feat.got(s,this,this.held));
    for (const { id } of fresh) this.done[id] = true;
    return fresh;
  }
  get rows() { return Object.entries(best).map(([key,[name,say]]) => [name,this.best[key] ? `${say(this.best[key].value)} · ${engines[this.best[key].drive]}` : "–"]); }
}
