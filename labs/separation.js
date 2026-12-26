const hot = "var(--accent)", cold = "var(--blue)", ink = "var(--ink)", soft = "var(--soft)";
const text = (x, y, label, colour = ink, size = 17, anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const round = n => +n.toFixed(2);

export function separationChart({ path: p }, plot) {
  const energy = plot === "cooling";
  const low = energy ? 0 : p.inlet - Math.max(10, p.span);
  const high = energy ? Math.max(5,p.outlets(.5).cooling * 1.15) : p.inlet + Math.max(10,p.span);
  const x = f => round(65 + (f - .1) * 525);
  const y = n => round(250 - 191 * (n - low) / (high - low));
  function series(key, colour) {
    const pts = Array.from({length:81}, (_,i) => {
      const f = (10+i)/100;
      return x(f) + " " + y(p.outlets(f)[key]);
    });
    return `<path d="M${pts.join("L")}" stroke="${colour}" stroke-width="3.5" fill="none"/>
      <circle cx="${x(p.fraction)}" cy="${y(p[key])}" fill="${colour}" stroke="var(--paper)" stroke-width="2" r="6"/>`;
  }
  return `<g class="separation-chart">
    ${text(12,25,energy ? "Cooling per kg supplied" : "Outlet temperature (K)",ink,19,"start")}
    ${text(492,25,energy ? p.cooling.toFixed(2)+" kJ/kg" : "Inlet "+p.inlet+" K",soft,18,"end")}
    ${[0,1,2,3,4].map(i => {
      const n = low + (high-low)*i/4;
      return `<path d="M65 ${y(n)}H485" stroke="var(--grid)"/>`+text(54,y(n)+6,+n.toFixed(energy?1:0),soft,16,"end");
    }).join("")}
    ${[10,30,50,70,90].map(n => text(x(n/100),276,n,soft)).join("")}
    ${text(275,306,"Cold fraction by mass (%)",ink,18)}
    <path d="M65 59V250H485" fill="none" stroke="var(--edge)"/>
    ${energy ? "" : `<path d="M65 ${y(p.inlet)}H485" stroke="${soft}" stroke-dasharray="5 5" stroke-width="2"/>`}
    <path d="M${x(p.fraction)} 51V250" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4"/>
    ${energy ? series("cooling",cold) : series("hot",hot)+series("cold",cold)}
  </g>`;
}
