(* IAPWS R6-95(2018), complete formula; attribution in shared coefficient table.
   Optional independent symbolic differentiation reference, not runtime port. *)
Iapws95Rows = Select[StringSplit /@ Import[FileNameJoin[{DirectoryName[$InputFileName],"..","oracle","iapws95-coefficients.txt"}],"Lines"],Length[#]>1&&MemberQ[{"I","P","G","N"},First[#]]&];
Iapws95ReadNumber[s_String] := If[StringContainsQ[s,"."],ToExpression[s<>"`60"],ToExpression[s]];
Iapws95Coefficients[key_String] := (Iapws95ReadNumber /@ Rest[#])& /@ Select[Iapws95Rows,First[#]==key&];
Iapws95Ideal[d_,t_] := With[{coeff=Iapws95Coefficients["I"]},
 Log[d]+coeff[[1,1]]+coeff[[2,1]]t+coeff[[3,1]]Log[t]+Total[(#[[1]] Log[1-Exp[-#[[2]]t]])& /@ Drop[coeff,3]]];
Iapws95Residual[d_,t_] :=
 Total[Function[row,With[{n=row[[1]],di=row[[2]],ti=row[[3]],c=row[[4]]},n d^di t^ti If[c==0,1,Exp[-d^c]]]] /@ Iapws95Coefficients["P"]]+
 Total[Function[row,With[{n=row[[1]],di=row[[2]],ti=row[[3]],alpha=row[[4]],beta=row[[5]],gamma=row[[6]],eps=row[[7]]},n d^di t^ti Exp[-alpha(d-eps)^2-beta(t-gamma)^2]]] /@ Iapws95Coefficients["G"]]+
 Total[Function[row,With[{n=row[[1]],a=row[[2]],b=row[[3]],B=row[[4]],C=row[[5]],D0=row[[6]],A=row[[7]],beta=row[[8]]},n d ((1-t+A ((d-1)^2)^(1/(2 beta)))^2+B ((d-1)^2)^a)^b Exp[-C(d-1)^2-D0(t-1)^2]]] /@ Iapws95Coefficients["N"]];
Iapws95DerivativeVector[expr_,d_,t_] := {expr,D[expr,d],D[expr,t],D[expr,{d,2}],D[expr,{t,2}],D[expr,d,t]};
Iapws95State[T_?NumericQ,rho_?NumericQ] :=
 Module[{d,t,R=46151805/100000,tc=647096/1000,rc=322,i,r,delta,tau,z,k,phi,pt,pc,cv,th},
  If[!(27316/100<=T<=635&&rho>0),Return[$Failed]];
  delta=rho/rc;tau=tc/T;
  i=Iapws95DerivativeVector[Iapws95Ideal[d,t],d,t]/.{d->delta,t->tau};
  r=Iapws95DerivativeVector[Iapws95Residual[d,t],d,t]/.{d->delta,t->tau};
  z=1+delta r[[2]];k=1+2delta r[[2]]+delta^2 r[[4]];
  phi=i[[1]]+r[[1]];pt=i[[3]]+r[[3]];cv=-R tau^2(i[[5]]+r[[5]]);th=z-delta tau r[[6]];
  <|"Pressure"->rho R T z,"Helmholtz"->R T phi,"Gibbs"->R T(phi+z),
    "InternalEnergy"->R T tau pt,"Entropy"->R(tau pt-phi),"Enthalpy"->R T(tau pt+z),
    "Cv"->cv,"Cp"->cv+R th^2/k,"dPdrho"->R T k,"dPdT"->rho R th,"Ideal"->i,"Residual"->r|>
 ]
