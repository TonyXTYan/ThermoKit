import { noteTable } from "./stat-axes.js";

const hot = "var(--accent)", cold = "var(--blue)", ink = "var(--ink)", soft = "var(--soft)";
const text = (x, y, label, colour = ink, size = 17, anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const round = n => +n.toFixed(2);

// One scale per plot for the entire slider range. At 10 bar the largest
// relative gap is d = 1 − 10^(−2/7). With 0.1 ≤ f ≤ 0.9 the outlets lie
// between 260(1 − 0.9d) and 360(1 + 0.9d) K. Cooling peaks at f = ½,
// giving at most cp · 360d / 4 ≈ 43.6 kJ/kg.
const temperatureTicks = [120,180,240,300,360,420,480,540];
const coolingTicks = [0,10,20,30,40,50];

export function separationChart({ path: p }, plot) {
  const energy = plot === "cooling";
  const keys = energy ? [["cooling","Cooling per kg supplied (kJ/kg)"]] : [["hot","Hot outlet (K)"],["cold","Cold outlet (K)"]];
  noteTable(() => ({ columns:["Cold fraction",...keys.map(([,name]) => name)], rows:Array.from({length:81},(_,i) => { const f = (10+i)/100, out = p.outlets(f); return [f,...keys.map(([key]) => out[key])]; }) }));
  const ticks = energy ? coolingTicks : temperatureTicks;
  const low = ticks[0], high = ticks.at(-1);
  const x = f => round(65 + (f - .1) * 525);
  const y = n => round(250 - 191 * (n - low) / (high - low));
  // Keep both colours visible even if the outlets coincide. The exact
  // plotted positions stay unchanged as the two curves come together.
  const overlap = !energy && y(p.cold) - y(p.hot) < 3.5;
  function series(key, colour) {
    const pts = Array.from({length:81}, (_,i) => {
      const f = (10+i)/100;
      return x(f) + " " + y(p.outlets(f)[key]);
    });
    const dashed = overlap && key === "cold" ? ' stroke-dasharray="8 8"' : "";
    const radius = overlap ? (key === "hot" ? 8 : 4) : 6;
    return `<path d="M${pts.join("L")}" stroke="${colour}" stroke-width="3.5" fill="none"${dashed}/>
      <circle cx="${x(p.fraction)}" cy="${y(p[key])}" fill="${colour}" stroke="var(--paper)" stroke-width="2" r="${radius}"/>`;
  }
  return `<g class="separation-chart">
    ${text(12,25,energy ? "Cooling per kg supplied (kJ/kg)" : "Outlet temperature (K)",ink,19,"start")}
    ${text(492,25,energy ? p.cooling.toFixed(2)+" kJ/kg" : "Inlet "+p.inlet+" K",soft,18,"end")}
    ${ticks.map(n => `<path d="M65 ${y(n)}H485" stroke="var(--grid)"/>`+text(54,y(n)+6,n,soft,16,"end")).join("")}
    ${[10,30,50,70,90].map(n => text(x(n/100),276,n,soft)).join("")}
    ${text(275,306,"Cold fraction by mass (%)",ink,18)}
    <path d="M65 59V250H485" fill="none" stroke="var(--edge)"/>
    ${energy ? "" : `<path d="M65 ${y(p.inlet)}H485" stroke="${soft}" stroke-dasharray="5 5" stroke-width="2"/>`}
    <path d="M${x(p.fraction)} 51V250" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4"/>
    ${energy ? series("cooling",cold) : series("hot",hot)+series("cold",cold)}
  </g>`;
}
