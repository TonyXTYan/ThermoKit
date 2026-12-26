// Ideal single-cylinder engine. The angle starts at exhaust TDC. Absolute
// pressure in kPa, volume in litres, 1 kPa L = 1 J. The pressure trace
// follows the first law for a well-mixed diatomic gas with constant γ.
const gamma = 1.4, g = gamma-1, ambient = 100, supply = 300, full = .5;
const rad = Math.PI/180;
const rod = 3.5; // length in crank radii, as in the cutaway
const limit = x => Math.max(0, Math.min(1,x));

export function fourStroke({cycle="petrol", compression, heat=650, advance, duration} = {}) {
  if (cycle !== "petrol" && cycle !== "diesel") throw new RangeError("Unknown ignition system");
  const diesel = cycle === "diesel";
  compression ??= diesel ? 17 : 10;
  advance ??= diesel ? 8 : 15;
  duration ??= diesel ? 54 : 36;
  for (const [value,lo,hi,name] of [[compression,8,20,"Compression ratio"], [heat,0,900,"Fuel energy"],
    [advance,0,30,"Timing advance"], [duration,30,80,"Burn duration"]]) {
    if (!Number.isFinite(value) || value<lo || value>hi) throw new RangeError(name+" out of range");
  }
  const clearance = full/compression;
  function volume(deg) {
    const a = deg*rad;
    const stroke = (1-Math.cos(a)+rod-Math.sqrt(rod**2-Math.sin(a)**2))/2;
    return clearance+(full-clearance)*stroke;
  }

  // Illustrative valve and combustion schedule. An ignition delay after
  // injection distinguishes the Diesel spray from the premixed spark case.
  const trigger = 360-advance, start = trigger+(diesel ? 8 : 0);
  const finish = start+duration, injectionEnd = start+duration/2;
  const fraction = deg => .5*(1-Math.cos(Math.PI*limit((deg-start)/duration)));
  // Integrating factor for dU = dQ - P dV is (V/V_BDC)^(γ-1).
  // Cache Simpson panels over the burn only. x runs from zero to one.
  const integrand = x => (volume(start+x*duration)/full)**g * heat*Math.PI/2*Math.sin(Math.PI*x);
  const panels = 128, prefix = [0];
  const integrate = (a,b) => (b-a)/6*(integrand(a)+4*integrand((a+b)/2)+integrand(b));
  for (let i=0; i<panels; i++) prefix.push(prefix[i]+integrate(i/panels,(i+1)/panels));
  const rejected = prefix[panels], W = heat-rejected;
  function weightedHeat(deg) {
    if (deg<=start) return 0;
    if (deg>=finish) return rejected;
    const x = (deg-start)/duration, i = Math.floor(x*panels);
    return prefix[i]+integrate(i/panels,x);
  }

  // At 540° the exhaust opens. Adiabatic blowdown at fixed volume
  // leaves a hot residual at ambient pressure. Solve the next intake
  // mixing equation for a periodic residual temperature (see README).
  const baseU = ambient*full/g, initialU = baseU/compression;
  const pressureRatio = 1+rejected/baseU;
  const residual = supply*(pressureRatio**(1/gamma)-1/compression)/(1-1/compression);
  const gasConstant = ambient*(clearance/residual+(full-clearance)/supply); // trapped mR
  const inletH = gamma*(baseU-initialU);
  const kinds = ["intake","compression","power","exhaust"];
  function at(t) {
    if (!Number.isFinite(t) || t<0 || t>4) throw new RangeError("Position outside four strokes");
    const deg = 180*t;
    const V = volume(deg), angle = deg*rad;
    const intake = t<1, exhaust = t>=3;
    const U = intake || exhaust ? ambient*V/g : (baseU+weightedHeat(deg))*(full/V)**g;
    const P = intake || exhaust ? ambient : g*U/V;
    const T = intake ? V/(clearance/residual+(V-clearance)/supply) : exhaust ? residual : P*V/gasConstant;
    const Q = heat*fraction(deg), dU = U-initialU;
    const H = intake ? gamma*dU : exhaust ? gamma*dU-rejected : inletH;
    const work = Q+H-dU;
    const lift = Number.isInteger(t) ? 0 : Math.sin(angle)**2;
    const inletLift = intake ? lift : 0, exhaustLift = exhaust && t<4 ? lift : 0;
    // Compare in timeline units so seeking to an event lands on its
    // intended side even when converting t back to degrees would round.
    const burning = heat>0 && t>=start/180 && t<finish/180;
    const injecting = heat>0 && diesel && t>=trigger/180 && t<injectionEnd/180;
    const spark = heat>0 && !diesel && t>=trigger/180 && t<(trigger+10)/180;
    const phase = t===4 ? "Cycle complete" : t===0 ? "Inlet opens"
      : t===3 ? (heat ? "Exhaust opens · blowdown" : "Exhaust opens") : intake ? (diesel || !heat ? "Air enters" : "Air and fuel enter")
      : exhaust ? (heat ? "Burnt gas leaves" : "Air leaves") : spark ? "Spark ignition" : injecting && !burning ? "Fuel injection"
      : burning ? (diesel && injecting ? "Compression ignition" : "Burning")
      : deg<360 ? "Both valves shut" : "Gas expands";
    return {deg,angle,V,P,T,U,dU,Q,H,W:work,phase,inletLift,exhaustLift,injecting,spark,burning};
  }
  // Pressure rises up to TDC and falls after the burn. Search all whole
  // degrees in between, including TDC when ignition is delayed.
  let peak = at(2);
  for (let n=361;n<=Math.ceil(finish);n++) {
    const s = at(n/180);
    if (s.P>peak.P) peak=s;
  }
  return {cycle, diesel, peak, compression, advance, duration, trigger, start, finish, injectionEnd,
    heat, W, rejected, residual, clearance, full, kinds, at, states:[0,1,2,3,4].map(at)};
}
