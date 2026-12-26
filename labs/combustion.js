import { jetShell } from "./jet-shell.js";
import { combustion } from "../js/brayton.js";

const text = (x, y, label, size = 18, fill = "var(--ink)", anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const grams = kg => (1000 * kg).toFixed(1) + " g";

function section(hot, flame) {
  const profile = [[27,55],[85,55],[133,81],[353,81],[420,51],[470,51]];
  const core = `<g stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 -36H94L141 -54H198L218 -27M24 36H94L141 54H198L218 27M226 -54H263L285 -24M226 54H263L285 24" class="stream" stroke-width="3" stroke="var(--blue)"/>
    <path d="M114 -14L150 -41H196M219 -41H264M287 -41H327L386 -20M114 14L150 41H196M219 41H264M287 41H327L386 20" stroke="var(--soft)" stroke-width="5"/>
    <path d="M49 -25H87L114 -10H134V10H114L87 25H49Z" fill="var(--trough)" stroke="var(--soft)" stroke-width="1.6"/>
    <ellipse cx="49" rx="8" ry="25" fill="var(--edge)" stroke="var(--ink)" stroke-width="1.5"/>
    <path d="M87 -25a8 25 0 0 0 0 50" stroke="var(--edge)" stroke-width="2"/>
    <path d="M10 0H134" stroke="var(--well)" stroke-width="8"/>
    <path d="M10 0H134" stroke="${hot}" stroke-width="4"/>
    <path d="M316 -12H449m-10 -7 10 7-10 7M316 12H449m-10 -7 10 7-10 7" stroke="var(--accent)" stroke-width="3" class="stream"/>
    <g transform="translate(133 0) scale(${flame} 1)">
      <path d="M0 0Q18 -36 49 -35L80 -22L68 -18Q108 -22 126 1Q106 16 79 14L89 23Q47 48 18 23Z" fill="${hot}"/>
      <path d="M0 0Q27 -26 58 -14L49 -7L96 0Q58 9 37 6L53 14Q20 18 0 0" fill="var(--ink)" opacity=".86"/>
    </g>
  </g>`;
  return `<g transform="translate(0 154) rotate(-3 255 0)">
    ${jetShell(profile,core)}
  </g>`;
}

export function burner({ path, depth }) {
  const { burn, states } = path;
  const { fuel, symbol, excess, fuelMass, heat } = burn;
  const hot = fuel === "hydrogen" ? "var(--blue)" : "var(--accent)";
  const flame = (4.5 / excess) ** .8;
  return `<desc id="heat-description">Compressed air mixes with ${grams(fuelMass)} of ${symbol} per kg of air, releasing ${heat.toFixed(1)} kJ.</desc>
    <g class="burner-core" fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${depth ? section(hot,flame) : `
      <path d="M23 94H84L128 72H353L422 103H486V204H422L353 235H128L84 213H23Z" fill="var(--well)"/>
      <path d="M23 97H84L128 75H353L422 106H486M23 210H84L128 232H353L422 201H486" stroke="var(--edge)" stroke-width="8"/>
      <path d="M114 139L150 108H196M219 108H264M287 108H327L386 130M114 168L150 199H196M219 199H264M287 199H327L386 177" stroke="var(--soft)" stroke-width="5"/>
      <path d="M36 111H95L140 89H198L218 127M36 196H95L140 218H198L218 180M226 89H263L285 130M226 218H263L285 177" class="stream" stroke-width="3" stroke="var(--blue)"/>
      <path d="M45 126V181H88L113 165H131V143H113L88 126Z" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>
      <path d="M18 153H131" stroke="${hot}" stroke-width="5"/>
      <path d="M316 141H484m-12 -8 12 8-12 8M316 166H484m-12 -8 12 8-12 8" stroke="var(--accent)" stroke-width="3" class="stream"/>
      <g transform="translate(133 154) scale(${flame} 1)">
        <path d="M0 0Q18 -36 49 -35L80 -22L68 -18Q108 -22 126 1Q106 16 79 14L89 23Q47 48 18 23Z" fill="${hot}" opacity=".78"/>
        <path d="M0 0Q27 -26 58 -14L49 -7L96 0Q58 9 37 6L53 14Q20 18 0 0" fill="var(--ink)" opacity=".86"/>
      </g>
      `}
      <path d="M42 57V95M259 45V71M452 58V98" stroke="var(--soft)" stroke-width="1.5"/>
    </g>
    ${text(44,22,"Air",18,"var(--blue)")}${text(44,47,Math.round(states[1].T)+" K")}
    ${text(259,32,"Constant pressure",18,"var(--soft)")}
    ${text(451,22,"Outlet",18,"var(--accent)")}${text(451,47,Math.round(states[2].T)+" K")}
    ${text(18,270,symbol+" fuel",18,"var(--soft)","start")}${text(18,298,grams(fuelMass),21,"var(--ink)","start")}
    ${text(245,270,"Air supplied",18,"var(--soft)")}${text(245,298,excess.toFixed(2)+" × required",20)}
    ${text(488,270,"Heat released",18,"var(--soft)","end")}${text(488,298,heat.toFixed(1)+" kJ",21,"var(--accent)","end")}`;
}

export function productsChart({ path: { burn } }) {
  const species = [["N2", "Nitrogen N₂"], ["O2", "Oxygen O₂"], ["H2O", "Water H₂O"], ["CO2", "Carbon dioxide CO₂"]];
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
