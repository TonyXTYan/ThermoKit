import { maxwell, meanSpeed, chanceH, collisionRate, diffusivity, wander, between, logReturn, logBinomial, evenFlux } from "../js/mixing-stats.js";
import { squares } from "../js/mixing.js";
import { axes, timeAxis } from "./stat-axes.js";
import { ink, soft, hot, cold, label, stroke } from "./space.js";

// The statistics of the mixing lab. Each has a plot, and for the page its own
// readings, key and note.
const whole = n => n.toLocaleString("en-GB");
const figures = (v,n=3) => Number.isFinite(v) ? String(+v.toPrecision(n)) : "–";
const samples = (lo,hi,n,f) => Array.from({length:n+1},(_,i)=>{ const v = lo+(hi-lo)*i/n; return [v,f(v)]; });
const bars = ({x,y},list,colour) => list.map(([a,b,v])=>v>0 ? `<rect x="${x(a)}" y="${y(v)}" width="${Math.max(.5,x(b)-x(a)-.6).toFixed(2)}" height="${(y(0)-y(v)).toFixed(2)}" fill="${colour}" opacity=".7"/>` : "").join("");
const dashed = 'stroke-dasharray="6 5"';
const middle = (text,y=127) => label(284,y,text,soft,17);
// A round number a little above v for the top of an axis.
function above(v,steps=[1,2,4,8,10]) {
  const p = 10**Math.floor(Math.log10(v)), k = steps.find(k=>k*p>=v*(1-1e-9));
  return k*p;
}
// Round numbers between two ends, about five of them.
function round(lo,hi) {
  const p = 10**Math.floor(Math.log10((hi-lo)/4)), step = p*[1,2,5,10].find(k=>k*p>=(hi-lo)/5.5), list = [];
  for (let k=Math.ceil(lo/step-1e-9);k*step<=hi*(1+1e-12);k++) list.push(+(k*step).toPrecision(8));
  return list;
}
// The same for a vertical axis in four parts, closer to v.
const top4 = v => above(v,[1,1.2,1.6,2,2.4,3.2,4,6,8,10]);
const solid = f => f.diameter>0, attracted = f => solid(f) && f.params.attract>0;
const temperatureOf = (all,dims) => all.reduce((a,b)=>a+b,0)/all.length/dims;
// The temperature that this gas has now. Points at the start are a sample at 1.
const heat = f => f.touched || solid(f) ? temperatureOf(squares(f),f.dims) : 1;
const even = f => f.params.launch==="equal";

// Counts on the left over time, against independent particles.
const counts = {
  label:"Fluctuations",
  chart(f) {
    const {count,x,stats:{counts,samples:taken,lo,width,sigma,from}} = f;
    // The binomial distribution, drawn smoothly through its values at whole numbers.
    const last = Math.min(count,lo+counts.length*width-1);
    const law = samples(lo,last,240,k=>width*Math.exp(logBinomial(count,x,k)));
    const top = top4(1.15*Math.max(...law.map(([,p])=>p),...counts.map(c=>taken>20 ? c/taken : 0)));
    const unit = 100/count, left = (lo-.5)*unit, right = (lo+counts.length*width-.5)*unit;
    const frame = axes({x:[left,right],y:[0,top],xlabel:"On the left (% of all)",ylabel:"Share of the time",title:"Fluctuations",
      value:taken ? "Spread "+figures(100*spreadOf(f)/count,2)+"% · expected "+figures(100*sigma/count,2)+"%":"Counting starts at "+figures(from),
      xticks:round(Math.max(0,left),Math.min(100,right))});
    return frame.grid+(taken ? bars(frame,counts.map((c,i)=>[(lo+i*width-.5)*unit,(lo+(i+1)*width-.5)*unit,c/taken]),hot):"")
      +frame.curve(law.map(([k,p])=>[k*unit,p]),ink,2.4);
  },
  info(f) {
    const {count,stats:{samples:taken,sigma}} = f;
    return {rows:[["Counts taken",whole(taken)],["Spread measured",taken>1 ? figures(spreadOf(f))+" particles":"–"],["Spread expected",figures(sigma)+" particles"],["Spread / total",figures(100*sigma/count,2)+"%"]],
      legend:[["This gas",hot],["Independent particles",ink]],
      note:"Each particle is on the left with chance x, whatever the others do, so the number there follows the binomial distribution. Its spread √(Nx(1−x)) grows more slowly than N. With 100 times more particles the percentage varies 10 times less, and for a real gas nobody would notice. "
        +(solid(f) ? "Solid particles get in each other's way, so their numbers vary a little less. ":"")+"Neighbouring counts are alike, so give it time or raise the playback speed."};
  },
};
function spreadOf({stats:{counts,samples:taken,lo,width}}) {
  const at = i => lo+i*width+(width-1)/2, mean = counts.reduce((s,c,i)=>s+c*at(i),0)/taken;
  return Math.sqrt(counts.reduce((s,c,i)=>s+c*(at(i)-mean)**2,0)/taken);
}

// Two gases have a distribution each. They are equal only once the gases share their energy.
const kinds = f => f.mode==="distinct" ? [["Gas A",hot,0,f.na],["Gas B",cold,f.na,f.count]] : [["This gas",hot,0,f.count]];
const speeds = {
  label:"Speeds",
  chart(f) {
    const {dims} = f, all = squares(f), T = temperatureOf(all,dims), list = kinds(f), split = list.length>1;
    const fewest = Math.min(...list.map(([,,from,to])=>to-from));
    const end = Math.max(4,above(4*Math.sqrt(T),[1,2,4,6,8,10]));
    // As many bars for the width of the curve in a hot gas as in a usual one.
    const n = Math.round(Math.max(12,Math.min(60,3*Math.cbrt(fewest)))*Math.min(2,end/4/Math.max(1,Math.sqrt(T)))), step = end/n;
    const shares = list.map(([,,from,to])=>{
      const tally = Array(n).fill(0);
      for (let i=from;i<to;i++) { const k = Math.floor(Math.sqrt(all[i])/step); if (k<n) tally[k]++; }
      return tally.map(c=>c/(to-from)/step);
    });
    const peak = maxwell(Math.sqrt((dims-1)*T),T,dims);
    const frame = axes({x:[0,end],y:[0,top4(Math.max(1.15*peak,Math.min(1.05*Math.max(...shares.flat()),3*peak)))],xlabel:"Speed",ylabel:"Share per unit speed",title:"Speeds now",value:"T = "+T.toFixed(3)+" T₀"});
    const cap = frame.y(0)-218;
    // Outlines keep both gases visible where their bars overlap.
    const outline = (values,colour) => frame.curve([[0,0],...values.flatMap((v,k)=>[[k*step,v],[(k+1)*step,v]]),[end,0]],colour,2,'class="species"');
    return frame.grid+`<defs><clipPath id="speed-plot"><rect x="79" y="${cap}" width="410" height="218"/></clipPath></defs><g clip-path="url(#speed-plot)">`
      +list.map(([,colour],g)=>split ? `<g opacity=".45">${bars(frame,shares[g].map((v,k)=>[k*step,(k+1)*step,v]),colour)}</g>`+outline(shares[g],colour)
        :bars(frame,shares[g].map((v,k)=>[k*step,(k+1)*step,v]),colour)).join("")
      +frame.curve(samples(0,end,200,v=>maxwell(v,T,dims)),ink,2.4)+"</g>";
  },
  info(f) {
    const all = squares(f), T = temperatureOf(all,f.dims), list = kinds(f);
    const mean = (from,to) => { let sum = 0; for (let i=from;i<to;i++) sum += Math.sqrt(all[i]); return figures(sum/(to-from)); };
    return {rows:[...(list.length>1 ? list.map(([name,,from,to])=>["Temperature of "+name.replace("Gas","gas"),temperatureOf(all.subarray(from,to),f.dims).toFixed(3)+" T₀"]):[]),
        ...list.map(([name,,from,to])=>[list.length>1 ? "Mean speed of "+name.replace("Gas","gas"):"Mean speed",mean(from,to)]),["Mean speed expected",figures(meanSpeed(T,f.dims))]],
      legend:[...list.map(([name,colour])=>[name,colour]),["Maxwell–Boltzmann",ink]],
      note:(list.length>1 ? "Each gas has its own bars. Their particles have equal masses, so at one temperature they have the same distribution. Heat one gas while the partition is closed, then press Play. ":"")
        +"The curve is the Maxwell–Boltzmann distribution with the energy that "+(list.length>1 ? "both gases have together. ":"this gas has. ")
        +(solid(f) ? "Collisions share the energy out and bring any gas to it. Start with all speeds equal, or heat a few particles, and watch."
          :"Points never meet, so each keeps its speed for ever. Start with all speeds equal, or heat a few particles: nothing brings them back to the curve until collisions are on.")
        +" Speeds are in units of the root-mean-square speed along one axis at the start, and T₀ is the usual temperature there."};
  },
};

// Boltzmann's H above its value in equilibrium, in two parts.

const entropy = {
  label:"H-theorem",
  chart(f) {
    const {trace,ds,count,t,window,h,change} = f, bounds = window ?? [0,Math.max(6,t)];
    const list = [...trace.filter(s=>s.t>=bounds[0]-1e-9 && s.t<t),{t:Math.min(t,bounds[1]),h,change}].map(s=>({...s,gap:Math.max(0,(ds-s.change)/count)}));
    const top = top4(1.1*Math.max(.35,...list.map(s=>Math.max(s.h,s.gap))));
    const frame = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,top],ylabel:"H above equilibrium",title:"Boltzmann's H",value:"Per particle · "+figures(list.at(-1).h+list.at(-1).gap)});
    const end = list.at(-1);
    return frame.grid+frame.curve(bounds.map(v=>[v,Math.min(top,chanceH(count))]),soft,2,dashed)
      +frame.curve(list.map(s=>[s.t,s.gap]),cold,2.6)+frame.dot(end.t,end.gap,cold)
      +frame.curve(list.map(s=>[s.t,s.h]),hot,2.6)+frame.dot(end.t,end.h,hot);
  },
  info(f) {
    const gap = Math.max(0,(f.ds-f.change)/f.count);
    return {rows:[["H from places",figures(gap)],["H from speeds",figures(f.h)],["Left by chance in speeds","≈ "+figures(chanceH(f.count),2)]],
      legend:[["Places",cold],["Speeds",hot],["Chance in speeds",soft]],
      note:"H is the average of ln f, where f is how crowded a place or a speed is. It is lowest in equilibrium, and minus NkB times its fall is the entropy gained. The places even out with or without collisions. The speeds "
        +(solid(f) ? "reach the Maxwell–Boltzmann distribution after a few collisions each. Start with all speeds equal to see it.":"cannot change without collisions. Turn them on, and start with all speeds equal.")
        +" It wobbles by chance, more so for few particles. Places count as two regions and speeds as 20 classes, which is why H can fall although the motion is reversible."
        +(attracted(f) ? " With attraction the energy moves between motion and bonds, and H leaves out the bonds.":"")};
  },
};

const pace = f => solid(f) ? collisionRate(f.count,f.diameter,f.fill,f.dims,heat(f)) : 0;
// Over the last half crossing, or longer where collisions are rare.
function measured(list,i,count) {
  const end = list[i];
  let j = i;
  while (j>0 && (end.t-list[j].t<.1 || (end.hits-list[j].hits<400 && end.t-list[j].t<.5))) j--;
  return end.t-list[j].t<.099 ? undefined : 2*(end.hits-list[j].hits)/count/(end.t-list[j].t);
}
const collisions = {
  label:"Collisions",
  chart(f) {
    const {trace,t,window,count,hits} = f, bounds = window ?? [0,Math.max(6,t)], theory = pace(f);
    const list = [...trace.filter(s=>s.t<t-1e-9),{t,hits}], rates = [];
    list.forEach((s,i)=>{ const r = measured(list,i,count); if (r!==undefined && s.t>=bounds[0]-1e-9) rates.push([s.t,r]); });
    const top = solid(f) ? top4(1.15*Math.max(theory,...rates.map(([,r])=>r))) : 1;
    const now = rates.at(-1)?.[1];
    const frame = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,top],ylabel:"Collisions per crossing",title:"Collisions of one particle",value:solid(f) && now!==undefined ? "Now "+figures(now):""});
    return frame.grid+(solid(f) ? (attracted(f) ? "":frame.curve(bounds.map(v=>[v,theory]),ink,2,dashed))+frame.curve(rates,hot,2.6)+(rates.length ? frame.dot(...rates.at(-1),hot):"")
      :middle("Points never meet. Turn on Particle collisions."));
  },
  info(f) {
    const list = [...f.trace.filter(s=>s.t<f.t-1e-9),{t:f.t,hits:f.hits}], now = measured(list,list.length-1,f.count), theory = pace(f);
    const path = rate => rate>0 ? figures(100*meanSpeed(heat(f),f.dims)/rate)+"% of the box":"–";
    return {rows:solid(f) ? [["Collisions so far",whole(f.hits)],["Collisions per crossing",now===undefined ? "–":figures(now)],...(attracted(f) ? []:[["Expected once even",figures(theory)]]),
        ["Mean free path",path(now)],...(attracted(f) ? []:[["Mean free path expected",path(theory)]])]:[["Mean free path","No limit"]],
      legend:solid(f) ? [["This gas",hot],...(attracted(f) ? []:[["Kinetic theory",ink]])]:[["This gas",hot]],
      note:solid(f) ? "The mean free path is the mean speed over the collision rate, and a crossing is the time to go one box length. A gas that expands into a vacuum starts crowded, so its rate falls. "
        +(attracted(f) ? "Attraction pulls particles together and raises the rate. The dashed line of kinetic theory is for hard particles alone, so it is left out.":"The dashed line is Enskog's rate for an even gas. Larger particles meet more often.")
        :"Points have no size, so they never meet and their free path ends only at the walls. Turn on Particle collisions."};
  },
};

const tens = v => v===0 ? "1" : v<0 ? String(+(10**v).toFixed(6)) : String(10**v);
const diffusion = {
  label:"Diffusion",
  chart(f) {
    const {count,dims,stats:{spread,limit}} = f, usable = !f.touched && !(even(f) && !solid(f)), D = solid(f) ? diffusivity(count,f.diameter,f.fill,dims):Infinity;
    const clip = v => Math.log10(Math.max(1.0001e-4,v)), x = [Math.log10(.02),Math.log10(6)], y = [-4,-1];
    const frame = axes({x,y,xticks:[.03,.1,.3,1,3].map(Math.log10),yticks:[-4,-3,-2,-1],xtickLabel:v=>figures(10**v,1),ytickLabel:tens,
      xlabel:"Time (box crossings)",ylabel:"Mean square distance",title:"Distance from the start",value:spread.length ? "Now "+figures(spread.at(-1)[1]):"Play to begin"});
    const line = (g,colour,attr,hi=x[1]) => frame.curve(samples(x[0],hi,120,v=>clip(g(10**v))),colour,2.2,attr);
    const edge = Math.log10(limit), reached = Math.log10(Math.sqrt(.1));
    return frame.grid+frame.curve([[x[0],edge],[x[1],edge]],soft,2,dashed)+(f.touched ? "":line(t=>t*t,cold,dashed,reached))
      +(usable && !attracted(f) ? line(t=>between(wander(t,D)),ink):"")
      +spread.filter(([t,v])=>t>=.0199 && v>1e-4).map(([t,v])=>frame.dot(Math.min(x[1],Math.log10(t)),Math.min(y[1],Math.log10(v)),hot,4)).join("");
  },
  info(f) {
    const {count,dims,stats:{spread,limit}} = f, D = solid(f) ? Math.sqrt(heat(f))*diffusivity(count,f.diameter,f.fill,dims):0;
    return {rows:[["Mean square distance",spread.length ? figures(spread.at(-1)[1]):"–"],["Limit set by the walls",figures(limit)],...(solid(f) && !attracted(f) ? [["Diffusion coefficient expected",figures(D)]]:[])],
      legend:[["This gas",hot],...(f.touched ? []:[["Straight flight",cold]]),...(f.touched || attracted(f) || even(f) && !solid(f) ? []:[["Expected",ink]]),["Walls",soft]],
      note:"How far the particles have gone up or down, squared and averaged, in box lengths. "+(f.touched ? "The limit set by the walls is for the places where they were at your last change. ":"That is across the direction of mixing, where the gas is even from the start. ")+"It grows as t² while they fly straight"
        +(solid(f) ? ", and as t once collisions turn them many times: that is diffusion. Use many particles to see both slopes. The walls end the growth. The curve joins Enskog's diffusion coefficient to straight flight, and is approximate."
          :". Without collisions it goes on until the walls end the growth. Turn on collisions with many particles and the slope changes to t, which is diffusion.")
        +(solid(f) && f.mode==="vacuum" ? " A gas that expands into a vacuum starts crowded, so it lags behind the curve at first.":"")};
  },
};

// Nitrogen at 300 K crosses 10 cm in this many seconds at its speed along one axis.
const crossing = .1/Math.sqrt(1.380649e-23*300/(28.0134*1.66053907e-27));
const age = 4.35e17, year = 3.156e7;
const power = log => Math.abs(log)<4 ? figures(10**log) : "10"+[...String(Math.round(log))].map(c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[c] ?? "⁻").join("");
function lasting(log) {
  const s = log+Math.log10(crossing);
  if (s>Math.log10(age)) return power(s-Math.log10(age))+" ages of the universe";
  const v = 10**s;
  return v<1e-3 ? figures(v*1e6,2)+" µs" : v<1 ? figures(v*1e3,2)+" ms" : v<3600 ? figures(v,2)+" s" : v<86400 ? figures(v/3600,2)+" hours" : v<year ? figures(v/86400,2)+" days" : whole(+(v/year).toPrecision(2))+" years";
}
// Half the mean speed along the box sets how often particles cross back. Collisions
// share out any heat added by hand, and points keep the speeds that they were given.
// At equal density each of two gases has N crossings to offer, N_A/x = N_B/(1−x), so
// their own means count equally, however many particles each has.
function expected(f) {
  const own = solid(f) || !f.touched ? [] : kinds(f).map(([,,from,to])=>{ let sum = 0; for (let i=from;i<to;i++) sum += Math.abs(f.start.du[i]); return sum/(to-from); });
  const thermal = Math.sqrt(heat(f)/(2*Math.PI));
  const flux = solid(f) ? thermal : f.touched ? own.reduce((a,b)=>a+b)/own.length/2 : even(f) ? evenFlux(f.dims) : thermal;
  return n => logReturn(f.mode,n,f.x,flux);
}
const recurrence = {
  label:"Return",
  chart(f) {
    const {count,stats:{returns,watched}} = f, end = count<=20 ? 20 : count<=40 ? 40 : above(1.05*count), law = expected(f), log = law(count);
    const high = Math.max(law(end),1), low = Math.min(-1,Math.floor(law(4))), step = Math.max(1,above((high-low)/5)), yticks = [];
    for (let v=Math.ceil(low/step)*step;v<=high*1.02+step;v+=step) yticks.push(v);
    const y = [low,yticks.at(-1)];
    const frame = axes({x:[0,end],y,yticks,xlabel:"Number of particles",ylabel:"log₁₀ of the time",title:"Time between returns",value:"Expected "+power(log)+" crossings",
      xtickLabel:v=>v>=1e5 ? v/1e6+"M" : v>=1e3 ? +(v/1e3).toPrecision(3)+"k" : String(Math.round(v)),ytickLabel:v=>v>=1e5 ? v/1e3+"k" : String(v).replace("-","−")});
    const place = frame.x(count), seen = returns ? Math.log10(watched/returns) : undefined;
    return frame.grid+frame.curve(samples(4,end,160,law),ink,2.4)
      +`<circle class="target" cx="${place}" cy="${frame.y(log)}" r="9" fill="none" stroke="${ink}" stroke-width="2"/>`
      +(seen===undefined ? "":frame.dot(count,Math.max(y[0],seen),hot,5.5));
  },
  info(f) {
    const {count,mode,stats:{returns,watched,looked}} = f, log = expected(f)(count);
    return {rows:[["Returns seen",looked ? whole(returns)+" in "+figures(watched)+" crossings":"Only watched up to 100 particles"],["Mean time between them",returns ? figures(watched/returns)+" crossings":"–"],
        ["Expected for points",power(log)+" crossings"],["In 10 cm of nitrogen",lasting(log)]],
      legend:[["This gas",hot],["Expected",ink]],
      note:(mode==="vacuum" ? "A return means that every particle is back on the left. ":mode==="distinct" ? "A return means that every particle is back on its own side. ":"With one gas a return only needs the same number on the left, whoever they are, so it happens all the time. ")
        +"Nothing forbids it. "+(mode==="same" ? "Compare Two gases, where the same motion almost never counts as a return.":"Each extra particle makes it rarer by the same factor, and that alone makes the expansion look one-way. Try Vacuum with 4 to 10 particles at a high playback speed.")
        +(solid(f) ? " The expected time is for points. Large solid particles take longer, because they have less room to gather in.":"")};
  },
};

export const statistics = {fluctuations:counts,maxwell:speeds,boltzmann:entropy,collisions,diffusion,recurrence};
