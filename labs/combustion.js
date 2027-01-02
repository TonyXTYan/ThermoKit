import { noteTable } from "./stat-axes.js";
import { iso, isoRing } from "./iso.js";
import { jetShell, station, sectionPath } from "./jet-shell.js";
import { combustion } from "../js/brayton.js";
import { burnerSignals } from "./plant-response.js";

const text = (x, y, label, size = 18, fill = "var(--ink)", anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const grams = kg => (1000 * kg).toFixed(1) + " g";

function section(hot, flame, signal) {
  const profile = [[0,30],[51,30],[92,47],[229,47],[279,29],[319,29]];
  const mirror = points => [-1,1].map(sign => sectionPath(points.map(([s,r]) => [s,r*sign]))).join("");
  const air = mirror([[-21,17],[50,17],[91,33],[131,33],[148,14]]) + mirror([[157,33],[183,33],[200,13]]);
  const liner = mirror([[62,9],[99,24],[128,24]]) + mirror([[150,24],[181,24]]) + mirror([[201,24],[227,24],[257,14]]);
  const out = mirror([[218,8],[355,8],[346,13]]) + mirror([[355,8],[346,3]]);
  const core = `<g stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="${air}" class="stream" stroke-width="${signal.intake}" stroke="var(--blue)"/>
    <path d="${liner}" stroke="var(--soft)" stroke-width="4"/>
    <path d="${sectionPath([[13,-12],[48,-12],[68,-6],[86,-6],[86,6],[68,6],[48,12],[13,12]])}Z"
      fill="var(--trough)" stroke="var(--soft)"/>
    <path d="${isoRing("xz",0,-13,0,12)}" fill="var(--edge)" stroke="var(--ink)"/>
    <path d="${sectionPath([[-38,0],[86,0]])}" stroke="${hot}" stroke-width="${signal.fuelWidth}"/>
    <path d="${out}" stroke="var(--accent)" stroke-width="${signal.exhaust}" class="stream"/>
    <g transform="translate(${iso(...station(86)).join(" ")}) rotate(-30) scale(${flame*.68} .65)">
      <path d="M0 0Q18 -36 49 -35L80 -22L68 -18Q108 -22 126 1Q106 16 79 14L89 23Q47 48 18 23Z" fill="${hot}"/>
      <path d="M0 0Q27 -26 58 -14L49 -7L96 0Q58 9 37 6L53 14Q20 18 0 0" fill="var(--paper)"/>
    </g>
  </g>`;
  return `<g transform="translate(105 213)">${jetShell(profile,core)}</g>`;
}

export function burner({ path, depth }) {
  const { burn, states } = path;
  const { fuel, symbol, excess, fuelMass, heat } = burn;
  const hot = fuel === "hydrogen" ? "var(--blue)" : "var(--accent)";
  const signal = burnerSignals(path);
  const flame = 1.45 * signal.flame;
  return `<desc id="heat-description">Compressed air mixes with ${grams(fuelMass)} of ${symbol} per kg of air, releasing ${heat.toFixed(1)} kJ.</desc>
    <g class="burner-core" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${depth ? section(hot,flame,signal) : `
      <path d="M23 94H84L128 72H353L422 103H486V204H422L353 235H128L84 213H23Z" fill="var(--well)"/>
      <path d="M23 97H84L128 75H353L422 106H486M23 210H84L128 232H353L422 201H486" stroke="var(--edge)" stroke-width="8"/>
      <path d="M114 139L150 108H196M219 108H264M287 108H327L386 130M114 168L150 199H196M219 199H264M287 199H327L386 177" stroke="var(--soft)" stroke-width="5"/>
      <path d="M36 111H95L140 89H198L218 127M36 196H95L140 218H198L218 180M226 89H263L285 130M226 218H263L285 177" class="stream" stroke-width="${signal.intake}" stroke="var(--blue)"/>
      <path d="M45 126V181H88L113 165H131V143H113L88 126Z" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>
      <path d="M18 153H131" stroke="${hot}" stroke-width="${signal.fuelWidth}"/>
      <path d="M316 141H484m-12 -8 12 8-12 8M316 166H484m-12 -8 12 8-12 8" stroke="var(--accent)" stroke-width="${signal.exhaust}" class="stream"/>
      <g transform="translate(133 154) scale(${flame} 1)">
        <path d="M0 0Q18 -36 49 -35L80 -22L68 -18Q108 -22 126 1Q106 16 79 14L89 23Q47 48 18 23Z" fill="${hot}" opacity=".78"/>
        <path d="M0 0Q27 -26 58 -14L49 -7L96 0Q58 9 37 6L53 14Q20 18 0 0" fill="var(--ink)" opacity=".86"/>
      </g>
      `}
      <path d="${depth ? "M55 56L94 173M229 45L237 72M451 101L399 70" : "M42 57V95M259 45V71M452 58V98"}" stroke="var(--soft)" stroke-width="1.5"/>
    </g>
    ${text(44,22,"Air",18,"var(--blue)")}${text(44,47,Math.round(states[1].T)+" K")}
    ${text(depth ? 229 : 259,32,"Constant pressure",18,"var(--soft)")}
    ${text(451,depth?125:22,"Outlet",18,"var(--accent)")}${text(451,depth?150:47,Math.round(states[2].T)+" K")}
    ${text(18,270,symbol+" fuel",18,"var(--soft)","start")}${text(18,298,grams(fuelMass),21,"var(--ink)","start")}
    ${text(245,270,"Air supplied",18,"var(--soft)")}${text(245,298,excess.toFixed(2)+" × required",20)}
    ${text(488,270,"Heat released",18,"var(--soft)","end")}${text(488,298,heat.toFixed(1)+" kJ",21,"var(--accent)","end")}`;
}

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
