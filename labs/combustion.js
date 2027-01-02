import { noteTable } from "./stat-axes.js";
import { combustion } from "../js/brayton.js";

const text = (x, y, label, size = 18, fill = "var(--ink)", anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const grams = kg => (1000 * kg).toFixed(1) + " g";

export function productsChart({ path: { burn } }) {
  const species = [["N2", "Nitrogen N₂"], ["O2", "Oxygen O₂"], ["H2O", "Water H₂O"], ["CO2", "Carbon dioxide CO₂"]];
  noteTable(() => ({ columns:["gas","Mass per kg of air (kg)"], rows:species.map(([id,name]) => [name,burn.products[id]]) }));
  return `${text(15,26,"Exhaust per kg of air",19,"var(--ink)","start")}
    ${species.map(([id, label], i) => {
      const y = 66 + 64 * i;
      const m = burn.products[id];
      return `${text(15, y, label, 18, "currentColor", "start")}${text(485, y, grams(m), 19, "var(--ink)", "end")}
        <rect x="15" y="${y+10}" width="470" height="14" fill="var(--trough)"/>
        <rect class="product" x="15" y="${y+10}" width="${470*m}" height="14" fill="${i===0 ? "var(--soft)" : i===1 ? "var(--blue)" : "var(--accent)"}"/>`;
    }).join("")}`;
}

export function burnerChart({ path }) {
  const { burn, states } = path;
  const x = lambda => 74 + (lambda - 2.5) * 201;
  const y = T => 254 - (T - 800) * 198 / 1600;
  const outlet = (fuel, lambda) => states[1].T + combustion(fuel, lambda).heat / 1.0045;
  noteTable(() => ({ columns:["fuel","Air supplied / air required","Outlet temperature (K)"], rows:[...["methane","hydrogen"].flatMap(fuel => Array.from({length:81},(_,j) => [fuel,2.5+j/40,outlet(fuel,2.5+j/40)])),["now: "+burn.fuel,burn.excess,states[2].T]] }));
  return `${text(74,27,"Outlet temperature (K)",19,"var(--ink)","start")}
    ${text(478,27,Math.round(states[2].T)+" K",20,"var(--ink)","end")}
    ${[800,1200,1600,2000,2400].map(T => `<path d="M74 ${y(T)}H476" stroke="var(--grid)"/>${text(63,y(T)+6,T,16,"currentColor","end")}`).join("")}
    ${[2.5,3,3.5,4,4.5].map(l => text(x(l),275,l,16,"currentColor")).join("")}
    <path d="M74 56V254H476" stroke="var(--edge)" fill="none"/>
    ${["methane","hydrogen"].map((fuel,i) => `<path fill="none" stroke="${i ? "var(--blue)" : "var(--accent)"}" stroke-width="${fuel===burn.fuel ? 4 : 2}" d="M${Array.from({length:81},(_,j) => {
      const l = 2.5 + j/40;
      return x(l).toFixed(2)+" "+y(outlet(fuel,l)).toFixed(2);
    }).join("L")}"/>`).join("")}
    <circle cx="${x(burn.excess)}" cy="${y(states[2].T)}" r="6.5" fill="var(--ink)" stroke="var(--paper)" stroke-width="2"/>
    ${text(275,306,"Air supplied / air required  λ",18)}`;
}
