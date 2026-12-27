"""Generate offline fluid tables with CoolProp 7.2.0 (optional, MIT).

Run python3 oracle/fluids.py to regenerate, or add --check to verify.
Water uses IAPWS-95. R134a uses the Tillner-Roth and Baehr equation.
Only computed properties, in kPa, K, kJ/kg, kJ/(kg K) and m³/kg, are shipped.
"""
import argparse
import json
from pathlib import Path
import CoolProp as CP

OUTPUT = Path(__file__).resolve().parents[1] / "js" / "fluid-data.js"


def line(values):
    return json.dumps([float(f"{x:.9g}") for x in values], separators=(",", ":"))


def table(name, fluid, start, stop, step, over):
    water = fluid == "Water"
    props = CP.AbstractState("HEOS", fluid)
    saturation, steam, dome = [], [], []
    for i in range(round((stop - start) / step) + 1):
        T = 273.15 + start + i * step
        props.update(CP.QT_INPUTS, 0, T)
        p, vf = props.p(), 1 / props.rhomass()
        row = [p / 1000, props.hmass() / 1000, props.smass() / 1000, vf]
        if water:
            # (∂T/∂p)s = T α v/cp and −(∂ln v/∂p)s = v/c² in kPa⁻¹.
            row += [1000 * T * props.isobaric_expansion_coefficient() * vf / props.cpmass(),
                    1000 * vf / props.speed_sound() ** 2]
        props.update(CP.QT_INPUTS, 1, T)
        h, s, v = props.hmass(), props.smass(), 1 / props.rhomass()
        saturation.append(line(row + [h / 1000, v]))
        if i % 2 == 0:
            excess = []
            for delta in over:
                props.update(CP.PT_INPUTS, p, T + delta)
                excess.extend([(props.hmass() - h) / 1000, (props.smass() - s) / 1000,
                               1 / (props.rhomass() * v)])
            steam.append(line(excess))

    # Include the rounded top of the two-phase envelope on each plot.
    Tc = props.T_critical()
    kelvins = [273.15 + c for c in range(round(stop) + 5, int(Tc - 273.15) - 4, 5)]
    for T in kelvins + [Tc - d for d in [4, 2, 1, .3, .05, .005, .0001]]:
        row = [T]
        for quality in [0, 1]:
            props.update(CP.QT_INPUTS, quality, T)
            if not quality:
                row.append(props.p() / 1000)
            row.extend([props.hmass() / 1000, props.smass() / 1000])
        dome.append(line(row))
    props.update(CP.DmassT_INPUTS, props.rhomass_critical(), Tc)
    h, s = props.hmass() / 1000, props.smass() / 1000
    dome.append(line([Tc, props.p() / 1000, h, s, h, s]))

    rows = lambda data: ",\n    ".join(data)
    return f"""export const {name} = {{
  start: {start}, step: {step}, over: {line(over)},
  // p, hf, sf, vf, [water dT/dp and −dlnv/dp at constant s], hg, vg
  sat: [
    {rows(saturation)}
  ],
  // Repeating Δh, Δs, v/vg for superheat values, at twice the saturation step.
  excess: [
    {rows(steam)}
  ],
  // Saturation curve above the control range, T, p, hf, sf, hg, sg.
  top: [
    {rows(dome)}
  ],
}};
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if CP.__version__ != "7.2.0":
        raise SystemExit("Use CoolProp 7.2.0 to reproduce these data.")
    data = "// Computed by oracle/fluids.py with CoolProp 7.2.0. See THIRD_PARTY_NOTICES.md.\n"
    data += table("water", "Water", 30, 300, 5, [5, 10, 20, 30, 40, 50, 60, 80, 100, 120, 140, 160, 180, 200])
    data += table("r134a", "R134a", -30, 55, 2.5, [2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55])
    if args.check:
        if OUTPUT.read_text(encoding="utf-8") != data:
            raise SystemExit("Fluid tables differ from CoolProp 7.2.0.")
    else:
        OUTPUT.write_text(data, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
