"""Compare the JavaScript cycles with direct CoolProp 7.2.0 HEOS flashes.

Run python3 oracle/check_fluids.py with Node.js on PATH. The probes cover
control limits, selected points between table nodes and a seeded sample.
Heat into the stream and shaft work out are positive, in kJ/kg.
"""
from itertools import product
import json
import math
from pathlib import Path
from random import Random
import subprocess

import CoolProp as CP


ROOT = Path(__file__).resolve().parents[1]
EVALUATE = """
import { readFileSync } from "node:fs";
import { rankine, refrigeration } from "./js/fluids.js";
const { water, refrigerant } = JSON.parse(readFileSync(0, "utf8"));
const steam = water.map(([boiler, condenser, superheat, turbine]) => {
  const { heat, W, efficiency } = rankine({ boiler, condenser, superheat, turbine });
  return [heat, W, efficiency];
});
const cooling = refrigerant.map(([evaporator, condenser, compressor]) => {
  const { heat, W, cop } = refrigeration({ evaporator, condenser, compressor });
  return [heat, W, cop];
});
console.log(JSON.stringify([steam, cooling]));
"""


def settings():
    # Include small superheats near the upper end of the boiler pressure
    # range, where the vapour properties vary rapidly with temperature.
    water = list(product(
        [160, 180, 230, 270, 290, 295, 298, 300], [30, 45, 60],
        [0, 3, 7.5, 15, 25, 35, 70, 100, 150, 190, 200], [70, 100]))
    refrigerant = list(product([-30, -18, 0, 10], [25, 38, 53, 55], [60, 100]))
    draw = Random(1234).uniform
    water.extend((draw(160, 300), draw(30, 60), draw(0, 200), draw(70, 100))
                 for _ in range(1000))
    refrigerant.extend((draw(-30, 10), draw(25, 55), draw(60, 100)) for _ in range(1000))
    return water, refrigerant


def rankine(fluid, boiler, condenser, superheat, turbine):
    # Saturation settings in °C, superheat in K. Use Pa and J/kg in HEOS.
    fluid.update(CP.QT_INPUTS, 0, condenser + 273.15)
    low, h1, s1 = fluid.p(), fluid.hmass(), fluid.smass()
    fluid.update(CP.QT_INPUTS, 1, boiler + 273.15)
    high = fluid.p()
    if superheat:
        fluid.update(CP.PT_INPUTS, high, boiler + 273.15 + superheat)
    h3, s3 = fluid.hmass(), fluid.smass()
    # Direct isentropic pump and turbine outlets bypass the lab's linear
    # liquid approximation and interpolated wet or superheated vapour.
    fluid.update(CP.PSmass_INPUTS, high, s1)
    pump = fluid.hmass() - h1
    heat = h3 - fluid.hmass()
    fluid.update(CP.PSmass_INPUTS, low, s3)
    work = (h3 - fluid.hmass()) * turbine / 100 - pump
    return heat / 1000, work / 1000, work / heat


def refrigeration(fluid, evaporator, condenser, compressor):
    fluid.update(CP.QT_INPUTS, 1, evaporator + 273.15)
    h1, s1 = fluid.hmass(), fluid.smass()
    fluid.update(CP.QT_INPUTS, 0, condenser + 273.15)
    heat = h1 - fluid.hmass()  # Isenthalpic valve, h4 = h3.
    fluid.update(CP.PSmass_INPUTS, fluid.p(), s1)
    drive = (fluid.hmass() - h1) * 100 / compressor
    return heat / 1000, -drive / 1000, heat / drive


def compare(name, reference, controls, results, performance, limits):
    fluid = CP.AbstractState("HEOS", name)
    labels = ("heat (kJ/kg)", "work (kJ/kg)", performance)
    maxima = [0.0] * len(labels)
    for inputs, actual in zip(controls, results, strict=True):
        expected = reference(fluid, *inputs)
        for i, (got, target) in enumerate(zip(actual, expected, strict=True)):
            if got is None or not math.isfinite(got) or not math.isfinite(target):
                raise ValueError(f"{name} {inputs} non-finite {labels[i]}")
            error = abs(got - target)
            if error > limits[i]:
                raise ValueError(f"{name} {inputs} {labels[i]} gave {got}, HEOS gave "
                                 f"{target}, absolute difference exceeds {limits[i]}")
            maxima[i] = max(maxima[i], error)
    errors = ", ".join(f"{label} {error:.6g}" for label, error in zip(labels, maxima))
    print(f"{name} {len(controls)} cases, maximum absolute differences in {errors}")


def main():
    if CP.__version__ != "7.2.0":
        raise SystemExit("Use CoolProp 7.2.0 to reproduce the fluid checks.")
    water, refrigerant = settings()
    steam, cooling = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", EVALUATE], cwd=ROOT, text=True,
        input=json.dumps({"water": water, "refrigerant": refrigerant})))
    # Absolute regression limits leave headroom for table interpolation,
    # rounding and the steam pump approximation. They are rounded upwards
    # from the observed sample errors, not bounds for arbitrary conditions.
    compare("Water", rankine, water, steam, "efficiency", (0.05, 0.025, 2e-6))
    compare("R134a", refrigeration, refrigerant, cooling, "COP", (5e-5, 2e-4, 1e-5))


if __name__ == "__main__":
    main()
