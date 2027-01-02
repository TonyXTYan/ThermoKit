import { define, range, choice } from "./kit/define.js";
import { rubberRun, most, films } from "../js/rubber-run.js";
import { entropy, inverseLangevin, pull, springSlope, strain, inner, common } from "../js/rubber.js";
import { bins, pointing } from "../js/chain.js";
import { axes, timeAxis } from "./stat-axes.js";
import { ink, soft, hot, cold, label, stroke, round, samples } from "./space.js";
import { bandStage, fridgeStage, fixed, signed, hook, ringAt, unitOf, oneIn } from "./rubber-view.js";

const fridge = p => p.scene==="fridge", single = p => p.scene==="band", byLength = p => single(p) && p.hold==="length";
const cm = l => 100*common.length*l;
// Every example sets everything, so that none keeps what the last one had changed.
const plain = { scene:"band", hold:"length", auto:"off", hand:"quick", stretch:1.5, load:600, pulled:0, rpm:2, low:2, high:6, lag:0, room:300, air:"fan", links:25, expands:"off" };

// Ends of a temperature axis go by 4 or 40 K, so that its five ticks are whole numbers.
const span = (values,room) => values.some(v=>Math.abs(v-room)>12) ? [40,40] : [4,8];
// Nice ends for an axis: whole steps that hold all the values and at least `least` of room.
function around(values,step,least) {
  let lo = Math.min(...values), hi = Math.max(...values);
  const more = Math.max(0,least-(hi-lo))/2;
  lo = Math.floor((lo-more)/step+1e-9)*step; hi = Math.ceil((hi+more)/step-1e-9)*step;
  return [lo,hi];
}
// Round steps from 0 that reach `top`, at most six of them.
function steps(top) {
  const ten = 10**Math.floor(Math.log10(top/5)), step = [1,2,2.5,5,10].map(v=>v*ten).find(v=>top/v<=6);
  return Array.from({length:Math.ceil(top/step-1e-9)+1},(_,i)=>+(i*step).toPrecision(6));
}
function even([lo,hi]) { const step = (hi-lo)/4; return Array.from({length:5},(_,i)=>+(lo+i*step).toPrecision(6)); }

function pullPlot(f) {
  const { band, T, l, F, top, params } = f, yticks = steps(pull(band,.93*top,380)), height = yticks.at(-1), end = cm(top);
  const { x, y, grid, curve, dot } = axes({ x:[9,end], y:[0,height], yticks, xticks:[9,...[20,30,40,50,60,70,80,90,100,110].filter((v,i)=>v<end-4 && (end<80 || i%2))], xlabel:"Length (cm)", ylabel:"Pull (N)", title:"Pull at "+fixed(T)+" K", value:fixed(F)+" N at "+fixed(cm(l))+" cm" });
  const law = (of,to=top) => samples(140,u=>1+(to-1)*u).map(e=>[cm(e),of(e)]).filter(([,v])=>v<=height);
  const spring = law(e=>band.nk*T*springSlope(e)/band.length), other = T<320 ? 380 : 260;
  // The turn of the wheel, or the work of the last stretch, under its own curve.
  const turn = fridge(params) ? lastTurn(f).map(p=>[cm(p.l),p.F]) : [];
  const room = fridge(params) ? "" : stroke("M"+[...law(e=>pull(band,e,T),l).map(([a,b])=>x(a)+" "+y(b)),x(cm(l))+" "+y(0),x(9)+" "+y(0)].join("L")+"Z","none",0,hot,'opacity=".14"');
  const load = params.hold==="weight" && single(params) ? curve([[9,f.load],[end,f.load]].filter(([,v])=>v<=height),ink,1.6,'stroke-dasharray="3 4"') : "";
  return grid+room+curve(spring,soft,2,'stroke-dasharray="6 5"')+curve(law(e=>pull(band,e,other)),other>T ? hot : cold,1.8,'opacity=".75" stroke-dasharray="2 4"')+curve(law(e=>pull(band,e,T)),hot,3)
    +load+(turn.length>2 ? curve(turn,ink,2) : "")+dot(cm(l),Math.min(F,height),ink,7);
}

// Of 20 equal parts of the cosine, how many links point into each. Two links at rest are as
// likely in one part as in another.
function linksPlot(f) {
  const { x, y, grid, curve } = axes({ x:[-1,1], y:[0,50], xticks:[-1,-.5,0,.5,1], xtickLabel:()=>"", xlabel:"Against the pull  ←  across  →  along it", ylabel:"Links (%)",
    title:"Where the links point", value:"now and in the last seconds" });
  const total = f.seen.reduce((a,b)=>a+b,0) || 1, wide = 2/bins;
  const bars = f.seen.map((n,i)=>[-1+i*wide,Math.min(50,100*n/total)]).filter(([,h])=>h>0).map(([a,h])=>stroke(`M${x(a+.008)} ${y(0)}V${y(h)}H${x(a+wide-.008)}V${y(0)}Z`,"none",0,cold,'opacity=".6"')).join("");
  return grid+bars+curve(samples(200,u=>2*u-1).map(c=>[c,100*wide*pointing(c,f.share)]).filter(([,v])=>v<=50),hot,3)+curve([[-1,5],[1,5]],soft,1.8,'stroke-dasharray="6 5"');
}

function timePlot(f) {
  const { window:bounds=[Math.max(0,f.t-120),Math.max(120,f.t)], history, room, params } = f, shown = history.filter(p=>p.t>=bounds[0]-1e-9);
  const now = { t:Math.min(f.t,bounds[1]), T:f.T, box:f.box, room }, all = [...shown.filter(p=>p.t<now.t),now];
  const values = all.flatMap(p=>fridge(params) ? [p.T,p.box,p.room] : [p.T,p.room]), [lo,hi] = around(values,...span(values,room));
  const { grid, curve, dot } = axes({ ...timeAxis(bounds,"Time (s)"), y:[lo,hi], yticks:even([lo,hi]), ylabel:"Temperature (K)", title:fridge(params) ? "Box, band and room" : "Band and room", value:fridge(params) ? "Box "+fixed(f.box)+" K" : fixed(f.T)+" K" });
  return grid+curve(all.map(p=>[p.t,p.room]),soft,2,'stroke-dasharray="6 5"')+curve(all.map(p=>[p.t,p.T]),hot,fridge(params) ? 1.6 : 2.8,fridge(params) ? 'opacity=".7"' : "")
    +(fridge(params) ? curve(all.map(p=>[p.t,p.box]),cold,3)+dot(now.t,f.box,cold,5.5) : "")+dot(now.t,f.T,hot,5.5);
}

const lastTurn = ({ history, angle }) => history.filter(p=>Math.abs(p.angle-angle)<=2*Math.PI+.02);
function entropyPlot(f) {
  const { band, params, history, room, T, l, S, top } = f, mJ = 1000;
  const wheelNow = fridge(params), track = [...(wheelNow ? lastTurn(f) : history.slice(-600)),{ T, S }];
  const ends = wheelNow ? [params.low,params.high] : [1,Math.min(top,Math.max(4,...history.slice(-600).map(p=>p.l),l))];
  const Ts = [...track.map(p=>p.T),room,...(wheelNow ? [f.box] : [])], [lo,hi] = around(Ts,...span(Ts,room));
  const xs = around([...track.map(p=>mJ*p.S),mJ*entropy(band,ends[0],room),mJ*entropy(band,ends[1],room)],...(Ts.some(v=>Math.abs(v-room)>12) ? [40,40] : [4,8]));
  const { x, y, grid, curve, dot } = axes({ x:xs, y:[lo,hi], xticks:even(xs), yticks:even([lo,hi]), xlabel:"Entropy of one band (mJ/K)", ylabel:"Temperature (K)", title:wheelNow ? "One turn of a band" : "Temperature and entropy", value:fixed(mJ*S,2)+" mJ/K" });
  const inside = ([a,b]) => a>=xs[0] && a<=xs[1] && b>=lo && b<=hi;
  const held = e => curve(samples(60,u=>lo+(hi-lo)*u).map(K=>[mJ*entropy(band,e,K),K]).filter(inside),soft,1.5,'stroke-dasharray="4 4"');
  const named = [], name = e => { const at = samples(60,u=>hi-(hi-lo)*u).map(K=>[mJ*entropy(band,e,K),K]).find(inside); if (!at || named.some(v=>Math.hypot(x(v[0])-x(at[0]),y(v[1])-y(at[1]))<22)) return ""; named.push(at); return label(Math.max(112,x(at[0])-9),Math.max(54,y(at[1])+4),fixed(e)+"×",soft,14,"end"); };
  const level = (K,colour) => curve([[xs[0],K],[xs[1],K]],colour,1.5,'opacity=".7"');
  const loop = wheelNow && track.length>3 ? stroke("M"+track.map(p=>x(mJ*p.S)+" "+y(p.T)).join("L")+"Z","none",0,cold,'opacity=".16"') : "";
  return grid+ends.map(held).join("")+ends.map(name).join("")+level(room,hot)+(wheelNow ? level(f.box,cold) : "")+loop+curve(track.map(p=>[mJ*p.S,p.T]),ink,2)+dot(mJ*S,T,ink,7);
}

const ready = f => ({ ...f, film:films[f.params.air], lost:strain(inner(f.band,f.l,f.T),f.band.N) });
const J = v => signed(v,2)+" J", mJK = v => signed(1000*v,2)+" mJ/K";

export const rubber = define({
  name:"rubber", tab:"Rubber band", title:"Rubber band", stats:true, live:true,
  line:"Take the ring and pull. Nothing in rubber is stretched like a spring: its chains only run out of ways to be crumpled.",
  tex:String.raw`F=\nu kT\,\frac{A}{3x}\,\mathcal{L}^{-1}(x)\left(\lambda-\frac{1}{\lambda^2}\right),\quad x=\sqrt{\frac{\lambda^2+2/\lambda}{3N}}`,
  formula:"F = ν k T A / (3x) times the inverse Langevin function of x, times (λ − 1/λ²), with x = √((λ² + 2/λ)/(3N))",
  params:{
    scene:choice("Show",[["band","One band"],["fridge","Fridge"]],"band"),
    hold:choice("What pulls it",[["length","A hand"],["weight","A weight"]],"length",{when:single}),
    links:range("Links in each chain",[12,100,1],25,{whole:true,hint:p=>"Fewer links are more chains, and each runs out sooner: at "+fixed(Math.sqrt(3*p.links))+" times"}),
    stretch:range("Length",[1,13.5,.05],1.5,{when:byLength,limits:p=>[1,most(p.links)],text:v=>fixed(v,2)+" times, "+fixed(cm(v))+" cm",brings:()=>({auto:"off"})}),
    load:range("Weight",[0,3000,50],600,{when:p=>single(p) && p.hold==="weight",unit:"g",whole:true}),
    auto:choice("Whose hand",[["on","The lab’s"],["off","Yours"]],"on",{when:byLength}),
    hand:choice("How fast it follows",[["quick","At once"],["slow","Slowly"]],"quick",{when:byLength}),
    pulled:range("Weight held at",[0,13.5,.05],0,{when:()=>false}),
    rpm:range("Turns a minute",[-8,8,.5],2,{when:fridge,text:v=>v<0 ? fixed(-v)+" backwards" : fixed(v)}),
    low:range("Shortest, at the bottom",[1.2,4,.1],2,{when:fridge,text:v=>fixed(v)+" times"}),
    high:range("Longest, at the top",[2,12,.1],6,{when:fridge,limits:p=>[Math.min(p.low+.5,most(p.links)),most(p.links)],text:v=>fixed(v)+" times"}),
    lag:range("Box turned by",[-90,90,5],0,{when:fridge,text:v=>fixed(v,0)+"°"}),
    room:range("Air around it",[260,380,1],300,{unit:"K",whole:true}),
    air:choice("Heat passes through",[["none","Nothing"],["still","Still air"],["fan","A fan"],["water","Water"]],"fan"),
    expands:choice("Ordinary expansion too",[["off","Off"],["on","On"]],"off"),
  },
  speeds:{ now:1, choices:[.25,1,5,20], names:["¼×","1×","5×","20×"], least:.05, most:30, says:x=>x===1 ? "Real time, but for the links" : x<1 ? `${+(1/x).toPrecision(2)} times slower than real time` : `${x} times faster than real time` },
  clock:{ end:120, step:.1, smooth:true, pace:()=>1, unit:"s" },
  simulate:rubberRun,
  plots:["pull","links","time","entropy"], plotLabels:["Force","Links","Temperature","Entropy"], stageLabel:"Band",
  pictures:{ stage:f=>fridge(f.params) ? fridgeStage(ready(f)) : bandStage(ready(f)), chart:(f,key)=>({ links:linksPlot, time:timePlot, entropy:entropyPlot })[key]?.(f) ?? pullPlot(f) },
  grabs(surface,plot,x,y,p,frame) {
    if (!single(p)) return null;
    const l = v => Math.max(1,Math.min(most(p.links),v));
    if (surface==="chart") return byLength(p) && plot==="pull" ? { key:"stretch", at:u=>l(1+(u-79)/410*(most(p.links)-1)) } : null;
    const end = ringAt(frame.l,frame.top), gap = y-end;
    if (Math.abs(x-hook.x)>36 || gap<-18 || gap>46) return null;
    return { key:p.hold==="weight" ? "pulled" : "stretch", at:(u,v)=>l((v-gap-hook.y)/unitOf(frame.top)), done:p.hold==="weight" ? { pulled:0 } : null };
  },
  moves:f=>!f.params ? [] : fridge(f.params) ? [["count","Count from now"]] : byLength(f.params) ? [["pull","Pull"],["release","Let go"]] : [["count","Count from now"]],
  does:(key,p)=>({ pull:{ stretch:Math.min(6,Math.floor(20*.94*most(p.links))/20) }, release:{ stretch:1 } })[key],
  info(frame,plot) {
    const f = ready(frame), { band, l, T, F, room, count:c, params:p, share, lost, last } = f, on = fridge(p);
    const y = inverseLangevin(share), total = c.dS+c.room;
    const cop = last && last.W>1e-9 ? last.cold/last.W : null, limit = room-f.box>.05 ? f.box/(room-f.box) : null;
    const rows = on ? [["Temperature of the box",fixed(f.box,2)+" K"],["Heat from the box for each joule of work",cop===null ? "–" : fixed(cop)+" J"],["Carnot’s limit, from this box to this room",limit===null ? "No limit yet" : fixed(limit,0)+" J"],
        ["Work in "+fixed(c.since,0)+" s",J(c.W)],["Heat taken from the box",J(c.cold)],["Entropy made, all told",mJK(total)]]
      : [["Work on the band",J(c.W)],["Heat into the band",J(c.Q)],["Energy it gained",J(c.dU)],["Entropy of the band",mJK(c.dS)],["Entropy of the room",mJK(c.room)],["Entropy made",mJK(total)]];
    const warm = T-room, doing = on ? p.rpm===0 ? "The wheel stands still, and the box warms up again" : f.box<room-.05 ? "The box is "+fixed(room-f.box)+" K colder than the room" : f.box>room+.05 ? "Turned this way it pumps heat into the box" : "Bands let go inside the box, and cool it"
      : f.slack ? "The band has gone slack" : Math.abs(warm)<.1 ? "As warm as the air, and its chains "+fixed(100*share,0)+"% straight" : warm>0 ? "Warmer than the air, so heat leaves it" : "Colder than the air, so heat enters it";
    return {
      variables:[["λ","Stretch",fixed(l,2)],["F","Pull",fixed(F)+" N"],["T","Band",fixed(T)+" K"],["x","Chain, straight",fixed(100*share,0)+"%"]],
      substitution:fixed(band.nk/band.volume*T/1e3,0)+" kPa × "+fixed(1e6*band.area)+" mm² × "+fixed(y/(3*share),2)+" × "+fixed(l-1/(l*l),2)+" ≈ "+fixed(F)+" N",
      rows, caption:doing,
      legend:plot==="links" ? [["Theory",hot],["This chain",cold],["At rest",soft]] : plot==="time" ? on ? [["Box",cold],["Outlined band",hot],["Room",soft]] : [["Band",hot],["Air",soft]]
        : plot==="entropy" ? [[on ? "Last turn" : "Last minute",ink],["Room",hot],...(on ? [["Box",cold]] : []),["Fixed length",soft]] : [["Now",hot],[T<320 ? "At 380 K, dotted" : "At 260 K, dotted",T<320 ? hot : cold],["Springs for chains, dashed",soft]],
      note:{ pull:"The warmer the band, the harder it pulls at one length. The dashed grey curve is for chains that never run out, a fair guess up to about "+fixed(.45*Math.sqrt(3*band.N))+" times. The shaded area is the work of a slow pull.",
        links:"Every direction is as likely as any other, but the ends are held apart. That alone tilts the links. Heat makes them wander faster and changes nothing in this plot.",
        time:on ? "The outlined band warms while it is stretched and cools while it shortens. The box follows slowly." : "A quick pull leaves no time for heat to get out. Then the band comes back to the temperature of the air.",
        entropy:on ? "Left and right are the two lengths, up and down the temperature. The area inside is the work of one band in a turn, and it runs against the clock of an engine." : "A quick pull goes straight up: the chains lose entropy, the motion of the atoms gains as much. Waiting then lets it out as heat." }[plot],
      description:on ? `A wheel with twelve rubber bands, longest at the top. Its left half is in a box at ${fixed(f.box)} kelvin, in a room at ${room} kelvin. ${doing}.`
        : `A rubber band ${fixed(cm(l))} centimetres long pulls with ${fixed(F)} newtons at ${fixed(T)} kelvin. Beside it one of its chains, ${fixed(100*share,0)} per cent straight, with ${oneIn(lost)} of its shapes left. ${doing}.`,
    };
  },
  resultTitle:"Since the count began",
  presets:[["Snap",{...plain,auto:"on"}],["Heat lifts a weight",{...plain,hold:"weight",room:360}],["Short chains",{...plain,links:12,stretch:4.5}],["Barely pulled",{...plain,stretch:1.05,expands:"on",room:340,hold:"length"}],["Fridge",{...plain,scene:"fridge"}]],
  tryIt:"Pull the ring quickly and read the temperature. Wait until the band is as warm as the air, then let go. Your lips can feel the same with a real band. Then choose Heat lifts a weight: hot air makes the band shorter.",
  guide:`<h2>A pull without a spring</h2><p>Rubber is a tangle of long chains, joined here and there into a net. Each chain is a row of stiff links that can point anywhere. Crumpled up it has an enormous number of shapes, and pulled straight it has only one. All shapes have the same energy, so nothing pushes the chain back. It wanders, and nearly all the shapes that it can wander into are crumpled ones. That is the whole pull.</p>
    <p>The entropy of a chain is k times the logarithm of the number of its shapes. The pull is T times the entropy that a little more length costs. So it grows in proportion to the absolute temperature, as the pressure of a gas does.</p>
    <h3>Warm when pulled, cold when let go</h3><p>An ideal band keeps its energy when it is stretched slowly, like an ideal gas that is squeezed slowly. The work that you do on it leaves as heat. Pull quickly and the heat has no time to leave, so the band warms. Let go and the chains crumple again, take the entropy from the motion of the atoms, and the band cools. Under a fixed weight, heating makes it shorter.</p>
    <h3>What is worked out</h3><p>Each chain has N links and is pulled by the inverse Langevin function of its share x of its full length. The net is the eight-chain model of Arruda and Boyce, with a factor of a half because the junctions move (the phantom network). Every force, heat and temperature comes from one free energy. The band is 9 cm long, 3 mm wide and 1 mm thick, with two strands. Heat crosses its surface at a rate that is only an estimate: 10, 50 and 600 W/(m² K) for still air, a fan and water.</p>
    <p>The chain up close is simulated. Two links at a time turn about their sum, which holds both ends where they are and favours no shape. <b>Links</b> compares it with the theory. It is drawn upright and slowed down many millions of times. The pale chains beside it are only there to show that it has neighbours.</p>
    <h3>What is measured</h3><p>One link is 0.934 nm long and weighs 128.6 g a mole, with 910 kg/m³, for natural rubber at 298 K (Svaneborg and Everaers, <a href="https://arxiv.org/abs/1808.03509">arXiv:1808.03509</a>). Its heat capacity is 1.8 J/K for each cm³ (Xie, Sebald and Guyomar, <a href="https://arxiv.org/abs/1604.02686">arXiv:1604.02686</a>). Its volume grows by 6.5 × 10⁻⁴ for each kelvin (Wood and Martin, J. Res. NBS 68A, 259, 1964).</p>
    <h3>Where it stops being right</h3><p>Natural rubber partly crystallises when it is pulled to more than about four times its length. Crystals give off heat as they form, so a real band can warm by 6 to 12 K at seven times its length, where this one gains about 6 K. They also make the way back differ from the way out. Both are left out here. So are friction inside the rubber, the small energy that bonds store as they turn, and breaking.</p>
    <p>With <b>Ordinary expansion</b> on, the band also swells a little when it is heated, as any solid does. Below about 1.07 times its length that wins: a band that is barely pulled then slackens when it is heated, and cools a little when it is pulled.</p>
    <h3>The fridge</h3><p>Twelve bands run from the rim of a wheel to a point below its middle. They are stretched in the room, where they give off heat, and shorten inside the box, where they take heat in. Ben Krasnow <a href="https://hackaday.com/2016/08/25/a-refrigerator-cooled-by-rubber-bands">built one</a>, and after five minutes of cranking his box was a couple of degrees colder. A laboratory machine with thin foils of natural rubber kept up 4.1 K (Ludwig and others, <a href="https://doi.org/10.1088/2515-7655/ad0cff">J. Phys. Energy 6, 015009</a>).</p>
    <p>No fridge can move more than T(box)/(T(room) − T(box)) joules of heat with one joule of work. This one stays below, because heat flows across gaps in temperature, and every band carries some warmth into the box. Turn it backwards and it warms the box instead. The heat capacity of the box, 20 J/K, and its leak, 0.1 W/K, are chosen for the lab.</p>`,
});
