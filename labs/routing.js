// Colours in the mass diagram track where the mass came from. They
// do not imply intact molecules after combustion.
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const text = (x, y, value, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${colour}">${value}</text>`;
const n = x => x.toFixed(2);
const bar = (x,y,width,height,fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

function flow({ path: p, t }) {
  const a = p.upper, b = p.lower;
  const k = 150 / p.feed;
  const middle = 64 + k * a.mass;
  const start = 76, end = 98;
  const hot = start + k * p.fuel;
  // A ribbon's thickness is constant all the way to the chamber.
  function band(x1, y1, x2, y2, m, colour) {
    if (!m) return "";
    const mid = (x1 + x2) / 2, h = k * m;
    return `<path d="M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2} v${h}
        C${mid} ${y2+h} ${mid} ${y1+h} ${x1} ${y1+h}Z" fill="${colour}" opacity=".55"/>`;
  }
  const node = (x,y,f,o) => bar(x,y,6,k*f,warm) + bar(x,y+k*f,6,k*o,cool);
  const focus = t < 1 ? 102 : t < 3 ? 252 : 399;
  return `<g class="route-chart">
    ${text(13,27,"Propellant flow",ink,21,"start")}${text(492,27,"kg/s",soft,18,"end")}
    ${band(108,start,252,64,a.fuel,warm)}
    ${band(108,start+k*a.fuel,252,middle+48,b.fuel,warm)}
    ${band(108,hot+43,252,64+k*a.fuel,a.oxygen,cool)}
    ${band(108,hot+43+k*a.oxygen,252,262-k*b.oxygen,b.oxygen,cool)}
    ${band(258,64,399,end,a.fuel,warm)}
    ${band(258,64+k*a.fuel,399,end+k*a.fuel,a.oxygen,cool)}
    ${band(258,middle+48,399,end+k*a.mass,b.fuel,warm)}
    ${band(258,262-k*b.oxygen,399,end+150-k*b.oxygen,b.oxygen,cool)}
    ${node(102,start,p.fuel,0)}${node(102,hot+43,0,p.oxygen)}
    ${node(252,64,a.fuel,a.oxygen)}${node(252,middle+48,b.fuel,b.oxygen)}
    ${bar(399,end,6,150,ink)}
    ${text(91,86,"Fuel",warm,17,"end")}${text(91,109,n(p.fuel),ink,20,"end")}
    ${text(91,202,"Oxygen",cool,17,"end")}${text(91,225,n(p.oxygen),ink,20,"end")}
    ${text(255,53,a.name+" · "+n(a.mass))}
    ${text(255,289,b.name+" · "+n(b.mass))}
    ${text(417,164,"Chamber",soft,17,"start")}${text(417,190,n(p.feed),ink,21,"start")}
    <circle cx="${focus+3}" cy="${focus===102 ? start-11 : focus===252 ? middle+24 : end-11}" r="5" fill="${ink}"/>
  </g>`;
}

function release({ path: p, gas }) {
  const width = x => 458 * x / p.total;
  const pair = (y,label,value,colour) =>
    text(26,y,label,soft,18,"start") + text(484,y,n(value)+" MW",ink,19,"end")
    + bar(26,y+11,458,15,"var(--trough)") + bar(26,y+11,width(value),15,colour);
  const dot = 26 + width(gas.released);
  return `<g class="release-chart">
    ${text(26,29,"Ideal chemical heat release",ink,21,"start")}
    ${pair(78,p.variant === "full" ? "Both preburners" : "Preburner",p.early,cool)}
    ${pair(149,"Main chamber",p.main,warm)}
    ${text(26,225,"Released so far",soft,18,"start")}${text(484,225,n(gas.released)+" MW",ink,19,"end")}
    ${bar(26,239,width(p.early),19,cool)}${bar(26+width(p.early),239,width(p.main),19,warm)}
    ${bar(dot,239,Math.max(0,484-dot),19,"var(--trough)")}
    <path d="M${dot} 234v29" stroke="${ink}" stroke-width="3"/>
    ${text(26,289,"0",soft,17,"start")}${text(484,289,n(p.total)+" MW",soft,17,"end")}
  </g>`;
}

export function rocketChart(frame,plot) {
  return plot === "release" ? release(frame) : flow(frame);
}
