// The demon's page: atoms with levels 0 and Δ, prepared one after another at x = Δ/(k_B T).
// A sensor reports each one, wrong with probability `error`. A swap of the levels takes Δ out
// of an excited atom and puts Δ into one in its ground state. Work is positive out, in k_B T.
import { feedback } from "./feedback.js";

export const pageLength = 20;
const term = p => p===0 ? 0 : -p*Math.log(p);

/** The mean cost of wiping a page, in k_B T: at least the entropy of its reports, by Landauer's bound. */
export function wipingCost({x,error},atoms=pageLength) {
  const {report} = feedback({x,error,act:"read"});
  return atoms*(term(report)+term(1-report));
}

/**
 * One page after another. With `hidden`, each page has an error of its own between 0 and ½, told only once the page is wiped.
 * `act("swap")` and `act("keep")` answer the atom that waits, `act("wipe")` pays for a full page, and `act("new")` starts another.
 */
export function demon({x=1,error=.1,hidden=false}={},random=Math.random) {
  feedback({x,error,act:"read"}); // refuses settings that it can't use
  let page, pages = 0;
  const draw = () => {
    const excited = random()<page.law.p, wrong = random()<page.error;
    return {excited,report:excited!==wrong};
  };
  function turn() {
    const e = hidden ? random()/2 : error;
    page = {error:e,law:feedback({x,error:e,act:"read"}),atoms:[],purse:0,rule:0,paid:null};
    page.next = draw();
  }
  turn();
  return {
    act(move) {
      const {atoms,law} = page;
      if ((move==="swap" || move==="keep") && page.next) {
        const {excited,report} = page.next, worth = excited ? x : -x;
        const gain = move==="swap" ? worth : 0;
        page.purse += gain;
        // What the best rule for this error would have made of the same atom.
        if (law.swap && report) page.rule += worth;
        atoms.push({excited,report,swapped:move==="swap",gain,purse:page.purse,rule:page.rule});
        page.next = atoms.length<pageLength ? draw() : null;
      } else if (move==="wipe" && !page.next && page.paid===null) page.paid = wipingCost({x,error:page.error});
      else if (move==="new" && page.paid!==null) { pages++; turn(); }
      else return false;
      return true;
    },
    state() {
      const {law,atoms,purse,rule,paid,next} = page;
      const phase = next ? "play" : paid===null ? "full" : "wiped";
      return {x,hidden,phase,pages,atoms:atoms.slice(),purse,rule,paid,report:next?.report ?? null,
        // A hidden error stays out of the state until the page is wiped.
        error:hidden && phase!=="wiped" ? null : page.error,law:hidden && phase!=="wiped" ? null : law};
    },
  };
}
