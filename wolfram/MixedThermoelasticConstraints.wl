(* Independent high-precision diagonal tensor solve. Input row: E,nu,T0,T1,
   three {alpha0,slope,reference}, three lock flags, three imposed strains. *)
ClearAll[MixedThermoelasticConstraintsReference];
MixedThermoelasticConstraintsReference[row_List] := Module[
 {y,nu,t0,t1,laws,flags,imposed,logs,thermal,g,k,lam,mat,locked,free,mech,tot,st,tr,dv,vol,u},
 If[Length[row]!=19 || !VectorQ[row,NumericQ],Return[$Failed]];
 {y,nu,t0,t1}=N[Map[Rationalize[#,0]&,Take[row,4]],100];
 If[!TrueQ[10^3<=y<=10^13 && -4/5<=nu<=49/100 && 1<=t0<=2000 && 1<=t1<=2000],Return[$Failed]];
 laws=Partition[N[Map[Rationalize[#,0]&,Take[row,{5,13}]],100],3];
 flags=Take[row,{14,16}];If[!VectorQ[flags,Function[x,TrueQ[x==0||x==1]]],Return[$Failed]];
 imposed=N[Map[Rationalize[#,0]&,Take[row,{17,19}]],100];
 If[!VectorQ[imposed,Function[x,TrueQ[Abs[x]<=.01&&(x==0||Abs[x]>=10^-100)]]],Return[$Failed]];
 If[!TrueQ[And@@Map[Function[q,1<=q[[3]]<=2000&&(q[[1]]==0||10^-30<=Abs[q[[1]]]<=.01)&&(q[[2]]==0||10^-30<=Abs[q[[2]]]<=10^-4)&&Max[Abs[q[[1]]+q[[2]](t0-q[[3]])],Abs[q[[1]]+q[[2]](t1-q[[3]])]]<=.02],laws]],Return[$Failed]];
 logs=Map[Function[q,(t1-t0)(q[[1]]+q[[2]]((t0+t1)/2-q[[3]]))],laws];
 thermal=Exp[logs]-1;g=y/(2(1+nu));k=y/(3(1-2nu));lam=k-2g/3;mat=ConstantArray[lam,{3,3}]+2g IdentityMatrix[3];
 locked=Select[Range[3],TrueQ[flags[[#]]==1]&];free=Complement[Range[3],locked];mech=ConstantArray[0,3];
 If[Length[locked]>0,mech[[locked]]=imposed[[locked]]-thermal[[locked]]];
 If[Length[free]>0&&Length[locked]>0,mech[[free]]=LinearSolve[mat[[free,free]],-mat[[free,locked]].mech[[locked]]]];
 tot=thermal+mech;If[Length[locked]>0,tot[[locked]]=imposed[[locked]]];
 If[Max[Abs[thermal]]>.01||Max[Abs[tot]]>.01||Max[Abs[mech]]>.02,Return[$Failed]];
 st=mat.mech;If[Length[free]>0,st[[free]]=ConstantArray[0,Length[free]]];tr=Total[mech];u=mech.st/2;dv=g Total[(mech-tr/3)^2];vol=k tr^2/2;
 Join[logs,thermal,mech,tot,st,{tr,Total[tot],Total[st]/3,dv,vol,u}]
]
