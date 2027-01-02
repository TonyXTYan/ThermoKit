import { stageBand } from "./focus.js";
// Both plots follow the same two turns as the piston, including the
// rapid release of pressure when the exhaust opens at bottom dead centre.
const left = 76, right = 482, top = 48, axis = 254;
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cold = "var(--blue)";
const text = (x,y,s,anchor="middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const round = v => Number(v.toFixed(2));
const cache = new WeakMap();

function axes(path, timing, kept) {
  const samples = Array.from({length:721}, (_,i) => path.at(i/180));
  samples.splice(540,0,path.at(3-1e-9));
  const bottom = timing ? 185 : axis;
  const ghost = kept ? Array.from({length:721}, (_,i) => kept.at(i/180)) : [];
  if (kept) ghost.splice(540,0,kept.at(3-1e-9));
  const peak = Math.max(...samples.concat(ghost).map(s => s.P))/100;
  const step = [1,2,5,10,20,25,40,50,100].find(n => 4*n>=peak*1.03);
  const X = deg => round(left+(right-left)*deg/720);
  const x = s => timing ? X(s.deg) : round(left+(right-left)*s.V/path.full);
  const y = p => round(bottom-(bottom-top)*p/(400*step));
  const line = (from,to,fy) => "M"+samples.slice(from,to).map(s=>x(s)+" "+fy(s)).join("L");
  const grid = [], divisions = timing ? 4 : 5;
  for (let i=0;i<=divisions;i++) {
    const col = X(720*i/divisions);
    grid.push(`<path d="M${col} ${top}V${axis}" stroke="var(--grid)"/>${text(col,276,(timing?180:100)*i)}`);
  }
  for (let i=0;i<=4;i++) {
    const row = y(i*100*step);
    grid.push(`<path d="M${left} ${row}H${right}" stroke="var(--grid)"/>${text(left-9,row+6,i*step,"end")}`);
  }
  const liftY = s => round(axis-40*(s.inletLift+s.exhaustLift));
  const band = timing && path.heat ? `<rect x="${X(path.start)}" y="${top}" width="${round(X(path.finish)-X(path.start))}" height="${bottom-top}" fill="${warm}" opacity=".18"/>
    <path d="M${X(path.trigger)} ${top}V${bottom}" stroke="${warm}" stroke-width="2" stroke-dasharray="5 4"/>` : "";
  const curves = timing ? `<path class="pressure-trace" d="${line(0,722,s=>y(s.P))}" stroke="${ink}"/>
    <path d="${line(0,181,liftY)}" stroke="${cold}"/>
    <path d="${line(541,722,liftY)}" stroke="${warm}"/>`
    : `<path d="${line(180,542,s=>y(s.P))}Z" fill="${warm}" fill-opacity=".14" stroke="none"/>
       <path d="${line(180,361,s=>y(s.P))}" stroke="${cold}"/>
       <path d="${line(360,542,s=>y(s.P))}" stroke="${warm}"/>
       <path d="${line(0,181,s=>y(s.P))}" stroke="${soft}" stroke-dasharray="6 4"/>`;
  const svg = `<g font-size="17" fill="${soft}">${grid.join("")}</g>
    <g font-size="18" fill="${ink}">
      <g transform="translate(18 ${(top+bottom)/2}) rotate(-90)">${text(0,0,"Pressure (bar)")}</g>
      ${text((left+right)/2,305,timing?"Crank angle (°)":"Cylinder volume (mL)")}
      ${timing ? text(left-8,240,"Lift","end")+text(X(255),237,"Inlet")+text(X(462),237,"Exhaust") : ""}
    </g>${band}
    <path d="M${left} ${top}V${bottom}H${right}M${left} ${axis}H${right}" stroke="var(--edge)" fill="none"/>
    <g fill="none" stroke-width="3" stroke-linejoin="round">${kept ? `<path class="kept-curve" d="M${ghost.slice(timing ? 0 : 180,timing ? 722 : 542).map(s => x(s)+" "+y(s.P)).join("L")}${timing ? "" : "Z"}" stroke="${ink}" stroke-width="2.2" stroke-dasharray="8 6" opacity=".6"/>` : ""}${curves}</g>`;
  return {svg,x,y,liftY,kept};
}

export function fourStrokePlot({path,gas,kept},plot) {
  const timing = plot!=="pv";
  if (!cache.has(path)) cache.set(path,{});
  const held = cache.get(path), {svg,x,y,liftY} = held[plot]?.kept===kept && held[plot] || (held[plot] = axes(path,timing,kept));
  const X = x(gas), Y = y(gas.P);
  const label = path.diesel ? "Injection" : "Spark";
  return `<g class="four-stroke-plot">
    ${timing && gas.deg<720 ? stageBand(left+Math.floor(gas.deg/180)*(right-left)/4,left+(1+Math.floor(gas.deg/180))*(right-left)/4,top,axis,gas.deg<360?cold:warm) : ""}
    <g fill="${ink}" font-size="19">
      ${text(18,25,Math.round(gas.deg)+"° · "+(gas.P/100).toFixed(2)+" bar","start")}
      ${text(right,25,path.heat ? label+" at "+path.trigger+"°" : "Fuel off","end")}
    </g>${svg}
    ${timing ? `<path d="M${X} ${top}V${axis}" stroke="${soft}" stroke-dasharray="4 4" stroke-width="1.5"/>
      <circle cx="${X}" cy="${liftY(gas)}" r="5" fill="${ink}"/>` : ""}
    <circle cx="${X}" cy="${Y}" r="12" fill="${warm}" opacity=".22"/>
    <circle class="pressure-marker" cx="${X}" cy="${Y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>
  </g>`;
}
