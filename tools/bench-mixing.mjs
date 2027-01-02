// node tools/bench-mixing.mjs     times the particles of the mixing lab in JavaScript and Rust
// Each figure is the median of several runs after a warm-up, on one thread.
import { cpus } from "node:os";
import { discs } from "../js/discs.js";
import { flight } from "../js/flight.js";
import { randomFrom } from "../labs/kit/run.js";

const median = list => list.sort((a,b)=>a-b)[list.length>>1];
const time = f => { const begin = performance.now(); f(); return performance.now()-begin; };
const show = (...cells) => console.log("| "+cells.join(" | ")+" |");
const ms = v => v<10 ? v.toFixed(2) : v.toFixed(0);

console.log(cpus()[0].model+", Node "+process.version+"\n");
show("Free particles","Count · JS","Count · Rust","Gain","Pixels · JS","Pixels · Rust","Gain");
show(...Array(7).fill("---:"));
for (const count of [1e3,1e4,1e5,1e6]) {
  const random = randomFrom(1), column = f => Float64Array.from({length:count},f), speed = () => 4*random()-2;
  const start = {u0:column(random),v0:column(random),du:column(speed),dv:column(speed)};
  const [js,rust] = ["js","rust"].map(name=>{
    const gas = flight(start,count/2,name), repeat = Math.max(1,Math.round(2e5/count));
    return ["left","cloud"].map(job=>{
      let t = .1;
      const once = () => time(()=>{ for (let k=0;k<repeat;k++) job==="left" ? gas.left(t+=.01,.5) : gas.cloud(t+=.01,800,400); })/repeat;
      once(); once();
      return median(Array.from({length:9},once));
    });
  });
  show(count.toLocaleString("en-GB"),ms(js[0]),ms(rust[0]),(js[0]/rust[0]).toFixed(1)+"×",ms(js[1]),ms(rust[1]),(js[1]/rust[1]).toFixed(1)+"×");
}
console.log("\nMilliseconds for one pass over every particle.\n");
show("Discs","Well (kT)","Start","One crossing · JS","One crossing · Rust","Gain");
show(...Array(6).fill("---:"));
for (const [count,well,cut,na] of [[80,0,.5,.5],[1000,0,.5,.5],[5000,0,.5,.5],[10000,0,.5,.5],[20000,0,.5,.5],[80,1,.5,.5],[500,1,.5,.5],[500,1,.2,1],[1000,1,.2,1],[2000,1,.2,1]]) {
  const part = count>=2000 || well && count>=500 ? .25 : 1;
  const [js,rust] = ["js","rust"].map(name=>median(Array.from({length:3},()=>{
    const gas = discs({count,na:count*na,cut,well},randomFrom(1),name);
    return time(()=>{ for (let k=1;k<=50*part;k++) gas.run(k/50); })/part;
  })));
  show(count.toLocaleString("en-GB"),well,na===1 ? "Vacuum, "+100*cut+"%" : "Two gases",ms(js),ms(rust),(js/rust).toFixed(1)+"×");
}
console.log("\nMilliseconds to follow every collision for one box crossing. The lab plays 0.36 crossings a second.");
