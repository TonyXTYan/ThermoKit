(* Independent exact analytic reference. Not a machine-range production port. *)
ClearAll[CanonicalReference,EinsteinReference,DebyeReference,ParamagnetReference,SyntheticSoftmaxReference];
CanonicalReference[energies_List,g_List,t_] := Module[{w,Z,p,u,S,Cv},
 If[!TrueQ[Length[energies]>0&&Length[energies]==Length[g]&&VectorQ[energies,NumericQ]&&VectorQ[g,IntegerQ]&&Min[g]>=1&&t>0],Return[$Failed]];
 w=g Exp[-energies/t];Z=Total[w];p=w/Z;u=p.energies;S=Log[Z]+u/t;Cv=Total[p (energies-u)^2]/t^2;
 {Z,p,u,-t Log[Z],S,Cv}];
SyntheticSoftmaxReference[logits_List,t_] := If[TrueQ[Length[logits]>0&&t>0],Exp[logits/t]/Total[Exp[logits/t]],$Failed];
EinsteinReference[spacing_,t_] := Module[{x,n,Z},
 If[!TrueQ[spacing>0&&t>0],Return[$Failed]];x=spacing/t;n=1/(Exp[x]-1);Z=Exp[-x/2]/(1-Exp[-x]);
 {Z,n,spacing(n+1/2),-t Log[Z],-Log[1-Exp[-x]]+x n,x^2 Exp[x]/(Exp[x]-1)^2}];
DebyeReference[theta_,t_] := If[TrueQ[theta>0&&t>0],
 9 (t/theta)^3 NIntegrate[If[x==0,0,x^4 Exp[-x]/(1-Exp[-x])^2],{x,0,theta/t},WorkingPrecision->40],$Failed];
ParamagnetReference[B_,mu_,t_] := Module[{x,Z},
 If[!TrueQ[mu>0&&t>0],Return[$Failed]];x=mu B/t;Z=2 Cosh[x];
 {Z,mu Tanh[x],-mu B Tanh[x],Log[Z]-x Tanh[x],x^2 Sech[x]^2,mu^2 Sech[x]^2/t,-t Log[Z]}];
