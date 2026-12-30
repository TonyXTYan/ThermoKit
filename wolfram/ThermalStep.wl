BeginPackage["ThermoKit`"]
ThermalStep::usage = "ThermalStep[method,s] gives {a, noise variance, stable, limiting variance} in damping times. Missing denotes no unique limit.";
Begin["`Private`"]
ThermalStep[method_, s_ /; NumericQ[s] && TrueQ[s > 0]] := Module[
  {x = If[MachineNumberQ[s], Rationalize[s, 0], s], a, v, stable, eq, row},
  {a, v} = Switch[method,
    "euler", {1-x, 2 x},
    "heun", {1-x+x^2/2, 2 x (1-x/2)^2},
    "midpoint", {(1-x/2)/(1+x/2), 2 x/(1+x/2)^2},
    "exact", {Exp[-x], 1-Exp[-2 x]},
    _, Return[$Failed]];
  stable = MemberQ[{"exact", "midpoint"}, method] || x < 2;
  eq = If[stable, Switch[method, "euler", 1/(1-x/2),
    "heun", (4-2 x)/(4-2 x+x^2), _, 1], Missing["NoUniqueLimit"]];
  row = {a, v, stable, eq};
  If[MachineNumberQ[s], N[row], row]
]
ThermalStep[_, _] := $Failed
End[]
EndPackage[]
