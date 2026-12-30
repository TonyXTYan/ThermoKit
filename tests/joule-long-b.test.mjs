// Ten seconds of the wilder scenes: faults in thin gas and in trapped bubbles show late.
import { test } from "node:test";
import { stays } from "./joule-stays.mjs";

for (const name of ["nitrogen", "quench"]) test(`Scene ${name}, ten seconds: nothing gets hotter, colder or harder pressed than it can`, () => stays(name, 1200));
