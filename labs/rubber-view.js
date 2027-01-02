// What the rubber band lab draws: the band, one of its chains up close, and the wheel that
// cools a box. All of it in the 510 by 312 units of the apparatus.
import { ink, soft, hot, cold, label, stroke, round } from "./space.js";
import { wheelStretch, wheel } from "../js/rubber-run.js";

const minus = s => s.replace("-","−");
export const fixed = (v,n=1) => minus((Math.abs(v)<.5*10**-n ? 0 : v).toFixed(n));
export const signed = (v,n=1) => (v>=.5*10**-n ? "+":"")+fixed(v,n);
/** Where the band hangs, and how long one resting length is. */
export const hook = { x:88, y:30 };
export const unitOf = top => Math.min(30,236/top);
export const ringAt = (l,top) => hook.y+unitOf(top)*l;

// Warmer than the air is orange and colder is blue, more so the larger the difference. At
// the temperature of the air it is grey.
const warmth = (T,room) => { const d = T-room; return [d>0 ? hot : cold,Math.min(1,Math.abs(d)/4)]; };
const tinted = (draw,T,room) => { const [colour,part] = warmth(T,room); return draw("var(--mid)","")+(part>.01 ? draw(colour,`opacity="${round(part)}"`) : ""); };

// Small waves that leave the band or enter it. Their strength follows the heat.
function waves(points,rate,t) {
  const size = Math.min(1,Math.abs(rate)/.5);
  if (size<.04) return "";
  const out = rate>0, shift = (t*.6)%1;
  return `<g fill="none" stroke="${out ? hot : cold}" stroke-width="2.4" stroke-linecap="round">`+points.map(([x,y,way],i)=>{
    const u = (shift+i*.37)%1, go = out ? u : 1-u, from = x+way*(3+11*go);
    return `<path d="M${round(from)} ${round(y)}q${3*way} -4 ${6*way} 0t${6*way} 0" opacity="${round(size*Math.sin(Math.PI*u))}"/>`;
  }).join("")+"</g>";
}

function loop(l,T,room,end) {
  const { x, y } = hook, thin = 1/Math.sqrt(l), w = round(Math.max(2.4,8.5*thin)), half = round(4+7*thin), r = Math.min(half,(end-y)/2);
  const path = `M${x-half} ${round(y+r)}V${round(end-r)}A${half} ${round(r)} 0 0 0 ${x+half} ${round(end-r)}V${round(y+r)}A${half} ${round(r)} 0 0 0 ${x-half} ${round(y+r)}Z`;
  return stroke(path,ink,w+2.4,"none",'stroke-linejoin="round"')+tinted((colour,more)=>stroke(path,colour,w,"none",`stroke-linejoin="round" ${more}`),T,room);
}

const ruler = top => {
  const last = Math.floor(top*9/10)*10, y = cm => round(hook.y+unitOf(top)*cm/9);
  return stroke(`M20 ${hook.y}V${y(last)}`,soft,1.3)+Array.from({length:last/10+1},(_,i)=>stroke(`M20 ${y(10*i)}h${i%2 ? 5 : 9}`,soft,1.3)+(i%2 ? "" : label(32,y(10*i)+5,i ? 10*i : "0 cm",soft,13,"start"))).join("");
};

function weight(y,grams) {
  const size = 13+11*Math.cbrt(grams/1000);
  return stroke(`M${hook.x} ${round(y)}v9`,ink,2.5)+`<path d="M${round(hook.x-size*.62)} ${round(y+9)}h${round(size*1.24)}l${round(size*.34)} ${round(size*1.15)}h${round(-size*1.92)}Z" fill="var(--trough)" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`
    +label(hook.x,round(y+9+size*.84),grams>=1000 ? fixed(grams/1000,2)+" kg" : grams+" g",ink,12);
}

/** One chain from junction to junction, straight down the pull. `at` is its place, and `tall` the room for its full length. */
export function chainPicture(joints,{ x, y, tall }) {
  const n = joints.length-1, s = tall/n, at = joints.map(([a,,c])=>[round(x+s*a),round(y+s*c)]);
  const pins = [at[0],at.at(-1)];
  const w = Math.max(1.5,Math.min(5,s*.34)), links = Array.from({length:n},(_,i)=>i).sort((i,j)=>joints[i][1]+joints[i+1][1]-joints[j][1]-joints[j+1][1]);
  const depth = i => round(.55+.45*Math.min(1,Math.max(0,.5+(joints[i][1]+joints[i+1][1])/12)));
  return links.map(i=>stroke(`M${at[i].join(" ")}L${at[i+1].join(" ")}`,"var(--paper)",w+2.4,"none",'stroke-linecap="round"')+stroke(`M${at[i].join(" ")}L${at[i+1].join(" ")}`,hot,w,"none",`stroke-linecap="round" opacity="${depth(i)}"`)
      +(s>4 ? `<circle cx="${at[i+1][0]}" cy="${at[i+1][1]}" r="${round(w*.62)}" fill="${ink}"/>` : "")).join("")
    +pins.map(([u,v])=>`<circle cx="${u}" cy="${v}" r="6.5" fill="${ink}" stroke="var(--paper)" stroke-width="1.5"/>`).join("");
}

// How many of its shapes at rest a chain still has, as one in so many.
export function oneIn(lost) {
  const log = lost/Math.LN10;
  if (log<.02) return "all of them";
  if (log<3) return "1 in "+fixed(Math.exp(lost),log<1 ? 1 : 0);
  const power = Math.floor(log), digits = String(power).replace(/\d/g,d=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]);
  return "1 in "+fixed(10**(log-power),1)+" × 10"+digits;
}

// The same links in another order make another shape with the same ends, and just as likely.
// So the chains around the one in front take its links, each in an order of its own.
function neighbour(joints,k) {
  const n = joints.length-1, hop = [7,11,13,17,19,23,29,31].find((v,i)=>i>=k%4 && n%v) ?? 1, turn = 2.399*(k+1), c = Math.cos(turn), s = Math.sin(turn), out = [[0,0,0]];
  for (let i=0;i<n;i++) {
    const j = (k+i*hop)%n, [x,y,z] = out[i], a = joints[j+1][0]-joints[j][0], b = joints[j+1][1]-joints[j][1];
    out.push([x+c*a-s*b,y+s*a+c*b,z+joints[j+1][2]-joints[j][2]]);
  }
  return out;
}
function net(joints,x,y,tall,l,[left,top,wide,high]) {
  const n = joints.length-1, s = tall/n, down = s*joints[n][2], across = Math.max(16,66/Math.sqrt(l)), every = n>40 ? Math.ceil(n/30) : 1;
  const shapes = Array.from({length:7},(_,k)=>neighbour(joints,k).filter((_,i)=>i%every===0 || i===n));
  let lines = "", pins = "";
  const columns = Math.ceil((wide/2+20)/across);
  for (let i=-columns;i<=columns;i++) for (let j=-2;;j++) {
    const u = x+i*across, v = y+(j+(i%2 ? .5 : 0))*down;
    if (v>top+high) break;
    if (v+down<top) continue;
    pins += `M${round(u)} ${round(v)}h0`;
    if (i || j) lines += "M"+shapes[(((i*5+j*3)%7)+7)%7].map(([a,,c])=>round(u+s*a)+" "+round(v+s*c)).join("L");
  }
  return stroke(lines,soft,1.3,"none",'stroke-linejoin="round" opacity=".34"')+stroke(pins,soft,5,"none",'stroke-linecap="round" opacity=".5"');
}
function lens(f,box) {
  const [x,y,w,h] = box, tall = h-82, middle = x+w/2, top = y+42;
  return `<defs><clipPath id="rubber-lens"><rect x="${x}" y="${y+30}" width="${w}" height="${h-62}"/></clipPath></defs>`
    +`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5"/>`
    +`<g clip-path="url(#rubber-lens)">`+net(f.joints,middle,top,tall,f.l,[x,y,w,h])+chainPicture(f.joints,{ x:middle, y:top, tall })+"</g>";
}

export function bandStage(f) {
  const { l, T, F, room, band, params } = f, end = ringAt(l,f.top), held = params.hold==="length" || params.pulled>0;
  const film = f.film*band.around*Math.sqrt(l)*(T-room), middle = (hook.y+end)/2, reach = Math.min(40,(end-hook.y)/2-8);
  const sides = [-1,1].flatMap(way=>[-.8,0,.8].map(u=>[hook.x+way*13,middle+u*Math.max(4,reach),way]));
  const arrow = 10+2.1*Math.sqrt(F*12), from = end+(held ? 9 : 0);
  const grip = held ? (params.hold==="weight" ? weight(end,params.load) : "")+`<circle class="grip" role="img" aria-label="Ring to pull" cx="${hook.x}" cy="${round(end+(params.hold==="weight" ? 0 : 5))}" r="8" fill="var(--paper)" stroke="${ink}" stroke-width="3"/>`
    +(params.hold==="length" && F>.05 ? stroke(`M${hook.x} ${round(from+5)}v${round(Math.min(arrow,300-from-5))}m-6 -8l6 8l6 -8`,ink,2.6) : "") : weight(end,params.load);
  const side = hook.x+44, at = Math.max(70,Math.min(250,middle));
  return stroke(`M46 ${hook.y-9}H130`,soft,5)+stroke(`M${hook.x} ${hook.y-8}v4`,ink,4)+ruler(f.top)
    +waves(sides,film,f.t)+loop(l,T,room,end)+`<circle cx="${hook.x}" cy="${hook.y}" r="5" fill="${ink}"/>`+grip
    +label(side,at-8,fixed(T)+" K",ink,18,"start")+label(side,at+11,Math.abs(T-room)<.05 ? "as the air" : fixed(Math.abs(T-room))+(T>room ? " K more" : " K less"),Math.abs(T-room)<.05 ? soft : T>room ? hot : cold,15,"start")+label(side,at+30,fixed(F)+" N",ink,15,"start")
    +(f.untried && !held ? label(hook.x,round(Math.min(300,end+58)),"Pull it down",hot,14) : params.hold==="length" && params.auto==="on" ? label(hook.x+44,round(Math.min(296,Math.max(at+52,end+9))),"Drag the",hot,14,"start")+label(hook.x+44,round(Math.min(296,Math.max(at+52,end+9)))+15,"ring",hot,14,"start") : "")
    +lens(f,[206,10,292,292])
    +label(220,33,"One chain, "+band.N+" links",ink,16,"start")+label(484,33,fixed(100*f.share,0)+"% straight",soft,15,"end")
    +label(220,291,"Shapes left",soft,15,"start")+label(484,291,oneIn(f.lost),hot,17,"end");
}

// The wheel. The pins of the bands go round with it, and their other ends hold on to one
// point below its middle, so a band is long at the top and short at the bottom.
const centre = { x:186, y:158, r:112 };
export function fridgeStage(f) {
  const { params, angle, Ts, box, room, last } = f, { low, high, lag } = params, { x, y, r } = centre, unit = r/((low+high)/2), hub = y+unit*(high-low)/2;
  const turned = `transform="rotate(${-lag} ${x} ${y})"`;
  const [boxColour,part] = warmth(box,room);
  const walls = `<g ${turned}><path d="M${x} ${y-134}H${x-120}a14 14 0 0 0 -14 14V${y+120}a14 14 0 0 0 14 14H${x}Z" fill="var(--trough)" stroke="var(--edge)" stroke-width="1.5"/>`
    +`<path d="M${x-7} ${y-123}H${x-114}a9 9 0 0 0 -9 9V${y+114}a9 9 0 0 0 9 9H${x-7}Z" fill="var(--well)"/><path d="M${x-7} ${y-123}H${x-114}a9 9 0 0 0 -9 9V${y+114}a9 9 0 0 0 9 9H${x-7}Z" fill="${boxColour}" opacity="${round(.34*part)}"/></g>`;
  const rim = `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${soft}" stroke-width="5"/>`;
  const bands = Ts.map((T,i)=>{
    const a = angle+i*2*Math.PI/wheel.bands, u = round(x+r*Math.cos(a)), v = round(y-r*Math.sin(a)), l = wheelStretch(params,a), w = round(Math.max(3,8/Math.sqrt(l)));
    const d = `M${x} ${round(hub)}L${u} ${v}`;
    return stroke(d,i ? "var(--paper)" : ink,w+(i ? 2 : 3.4),"none",'stroke-linecap="round"')+tinted((colour,more)=>stroke(d,colour,w,"none",`stroke-linecap="round" ${more}`),T,room)
      +`<circle cx="${u}" cy="${v}" r="${i ? 3.6 : 6}" fill="${i ? ink : "var(--paper)"}" stroke="${ink}" stroke-width="${i ? 0 : 2.5}"/>`;
  });
  const way = Math.sign(params.rpm), arc = way ? `<g transform="rotate(${way>0 ? -52 : 52} ${x} ${y}) ${way>0 ? "" : `translate(${2*x} 0) scale(-1 1)`}">`+stroke(`M${x+22} ${y-r-12}A${r+14} ${r+14} 0 0 0 ${x-22} ${y-r-12}m9 -7l-9 7l8 8`,ink,2.6)+"</g>" : "";
  const per = last && Math.abs(last.seconds)>0 ? 1/last.seconds : 0;
  const note = (at,name,watts,colour) => label(330,at,name,soft,14,"start")+label(498,at,per ? fixed(1000*watts*per,0)+" mW" : "first turn",colour,15,"end");
  return walls+rim+bands.slice(1).join("")+bands[0]+`<circle cx="${x}" cy="${round(hub)}" r="8" fill="${ink}"/>`+`<circle cx="${x}" cy="${y}" r="3" fill="${soft}"/>`+arc
    +`<g paint-order="stroke" stroke="var(--well)" stroke-width="4">${label(64,y+102,"Box",soft,14,"start")}${label(64,y+121,fixed(box)+" K",Math.abs(box-room)<.05 ? ink : box<room ? cold : hot,18,"start")}</g>`
    +`<rect x="322" y="10" width="178" height="176" rx="10" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5"/>`
    +label(334,31,"Outlined band",ink,14,"start")+label(490,31,fixed(f.T)+" K",f.T>room+.05 ? hot : f.T<room-.05 ? cold : ink,15,"end")
    +`<g transform="translate(411 0)">${chainPicture(f.joints,{ x:0, y:46, tall:126 })}</g>`
    +label(330,211,"Room",soft,14,"start")+label(498,211,fixed(room)+" K",ink,16,"end")
    +note(234,"Work",last?.W ?? 0,ink)+note(256,"Out of the box",last?.cold ?? 0,cold)+note(278,"Into the room",last?.out ?? 0,hot)+note(300,"Leaks back",last?.leak ?? 0,soft);
}
