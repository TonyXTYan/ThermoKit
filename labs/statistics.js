// The order follows the route from counting states to collective behaviour.
import { entropy } from "./entropy.js";
import { mixing } from "./mixing.js";
import { boltzmannLab } from "./boltzmann.js";
import { brownian } from "./brownian.js";
import { ising } from "./ising.js";
import { lattice } from "./lattice.js";
import { quantumLab } from "./quantum.js";
import { radiationLab } from "./radiation.js";
import { phases } from "./phases.js";
import { feedbackLab } from "./feedback.js";
import { bosonsLab } from "./bosons.js";
import { rubber } from "./rubber.js";

export const statistics = [entropy,mixing,boltzmannLab,brownian,ising,lattice,quantumLab,radiationLab,phases,feedbackLab,bosonsLab,rubber];
