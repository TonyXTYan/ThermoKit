BeginPackage["ThermoKit`"]
ThermalStep::usage = "ThermalStep[method,s] gives {a, noise variance, stable, limiting variance} in damping times. Missing denotes no unique limit.";
Begin["`Private`"]
ThermalStep[method_, s_ /; NumericQ[s] && TrueQ[s > 0]] := Module[
  {a, v, stable, eq, u},
  {a, v} = Switch[method,
    "euler", {1-s, 2 s},
    "heun", {1-s (1-s/2), 2 s (1-s/2)^2},
    "midpoint", {(1-s/2)/(1+s/2), If[s > 2, u = 2/s; 4 u/(1+u)^2, 2 s/(1+s/2)^2]},
    "exact", {Exp[-s], If[MachineNumberQ[s] && s < 1/2,
      2 Exp[-s] Sinh[s], 1-Exp[-2 s]]},
    _, Return[$Failed]];
  stable = MemberQ[{"exact", "midpoint"}, method] || s < 2;
  eq = If[stable, Switch[method, "euler", 1/(1-s/2),
    "heun", (4-2 s)/(4-2 s+s^2), _, 1], Missing["NoUniqueLimit"]];
  {a, v, stable, eq}
]
ThermalStep[_, _] := $Failed
End[]
EndPackage[]
