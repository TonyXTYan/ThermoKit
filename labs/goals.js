// Goals for the engine labs. `got` looks at what the lab comes to at its settings. The page
// remembers them on this device and sends them nowhere.
export const goals = {
  race:[
    { id:"photo", name:"Photo finish", how:"Get all five engines within 10 points of each other.", got:o => o.running===5 && o.spread<=.1 },
    { id:"close", name:"Nearly perfect", how:"Bring an engine other than the Stirling to within 2 points of the limit.", got:o => o.closest<=.02 },
    { id:"steam", name:"Full steam", how:"Let the steam engine win.", got:o => o.best==="rankine" },
  ],
  carnot:[
    { id:"wide", name:"Worlds apart", how:"Reach an efficiency of 75%.", got:o => o.mode==="engine" && o.value>=.75 },
    { id:"pump", name:"Ten for one", how:"Move ten joules of heat with one joule of work, as a heat pump.", got:o => o.mode==="pump" && o.value>=10 },
    { id:"fridge", name:"Cold store", how:"Keep the cold side at 250 K or less with a cooling COP of 5.", got:o => o.mode==="fridge" && o.cold<=250 && o.value>=5 },
  ],
  engines:[
    { id:"otto", name:"Tight squeeze", how:"Reach an efficiency of 67%.", got:o => o.value>=.67 },
    { id:"diesel", name:"Oil burner", how:"Get 60% from a Diesel cycle.", got:o => o.cycle==="diesel" && o.value>=.6 },
    { id:"smooth", name:"Smooth running", how:"Do 400 J of work with a speed swing of 100 rpm at most.", got:o => o.work>=400 && o.swing<=100 },
  ],
  "four-stroke":[
    { id:"knock", name:"On the edge", how:"Get 500 J from petrol without knock.", got:o => !o.diesel && o.work>=500 && o.knock.at===null },
    { id:"lean", name:"Every drop", how:"Turn 61% of the petrol into work without knock.", got:o => !o.diesel && o.efficiency>=.61 && o.knock.at===null },
    { id:"gentle", name:"Gentle push", how:"Do 300 J of work and keep the pressure below 35 bar.", got:o => o.work>=300 && o.peak<35 },
  ],
  brayton:[
    { id:"high", name:"High pressure", how:"Reach an efficiency of 45%.", got:o => o.value>=.45 },
    { id:"strong", name:"Strong shaft", how:"Get 480 kJ of work from each kilogram of air.", got:o => o.work>=480 },
    { id:"cool", name:"Cool blades", how:"Keep the turbine below 1400 K and still reach 38%.", got:o => o.hottest<1400 && o.value>=.38 },
  ],
  combustion:[
    { id:"clean", name:"Only water", how:"Heat the air to 1500 K or more without making carbon dioxide.", got:o => o.fuel==="hydrogen" && o.outlet>=1500 },
    { id:"target", name:"Just right", how:"Bring the outlet to within 5 K of 1400 K.", got:o => Math.abs(o.outlet-1400)<=5 },
    { id:"sip", name:"A sip of fuel", how:"Pass 1300 K on less than 8 g of fuel.", got:o => o.grams<8 && o.outlet>=1300 },
  ],
  ramjet:[
    { id:"push", name:"Full push", how:"Reach a specific thrust of 520 m/s.", got:o => o.thrust>=520 },
    { id:"thrift", name:"Long range", how:"Turn 55% of the fuel's heat into thrust work.", got:o => o.heat>0 && o.efficiency>=.55 },
    { id:"coast", name:"Dead heat", how:"Keep the burner lit with no net thrust, to within 5 m/s.", got:o => o.heat>0 && Math.abs(o.thrust)<=5 },
  ],
  "staged-combustion":[
    { id:"half", name:"Half before", how:"Release half of the heat before the turbines.", got:o => o.early>=.5 },
    { id:"oxygen", name:"Oxygen does the work", how:"Send 85% of the propellant through an oxygen-rich turbine.", got:o => o.variant==="oxidiser" && o.through>=.85 },
    { id:"main", name:"Save it for last", how:"Release 90 MW in the main chamber.", got:o => o.main>=90 },
  ],
  rankine:[
    { id:"hot", name:"Hot and hard", how:"Reach an efficiency of 37%.", got:o => o.value>=.37 },
    { id:"dry", name:"Dry blades", how:"Keep the steam at the outlet at least 95% dry.", got:o => o.liquid<=.05 },
    { id:"both", name:"Best of both", how:"Reach 33% with no more than 12% liquid at the outlet.", got:o => o.value>=.33 && o.liquid<=.12 },
  ],
  refrigeration:[
    { id:"easy", name:"Easy cooling", how:"Reach a cooling COP of 7.", got:o => !o.warm && o.value>=7 },
    { id:"deep", name:"Deep freeze", how:"Cool at −25 °C or below with a COP of 2.5.", got:o => !o.warm && o.evaporator<=-25 && o.value>=2.5 },
    { id:"warm", name:"Warm house", how:"Heat with a COP of 4 while it is −10 °C outdoors or colder.", got:o => o.warm && o.evaporator<=-10 && o.value>=4 },
  ],
  vortex:[
    { id:"cold", name:"Frosty", how:"Cool the cold stream to 220 K.", got:o => o.cold<=220 },
    { id:"most", name:"Most cooling", how:"Get 25 kJ of cooling from each kilogram of air.", got:o => o.cooling>=25 },
    { id:"hot", name:"Hot end", how:"Heat the hot stream to 420 K.", got:o => o.hot>=420 },
  ],
};
export const goalsOf = lab => goals[lab] ?? [];

export class Goals {
  constructor(text = "") {
    this.done = {};
    // Anything can be in the store of a browser, so take only what makes sense.
    let was = null;
    try { was = JSON.parse(text); } catch { /* Nothing yet. */ }
    for (const [lab,list] of Object.entries(goals)) for (const { id } of list) if (was?.[lab+"/"+id]===true) this.done[lab+"/"+id] = true;
  }
  get text() { return JSON.stringify(this.done); }
  has(lab, id) { return !!this.done[lab+"/"+id]; }
  count(lab) { return goalsOf(lab).filter(({ id }) => this.has(lab,id)).length; }
  // Returns the goals of this lab that are new.
  update(lab, out) {
    const fresh = goalsOf(lab).filter(goal => !this.has(lab,goal.id) && goal.got(out));
    for (const { id } of fresh) this.done[lab+"/"+id] = true;
    return fresh;
  }
  forget(lab) { for (const { id } of goalsOf(lab)) delete this.done[lab+"/"+id]; }
}
