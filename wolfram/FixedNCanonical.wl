(* Exact finite reference enumeration; symbolic or exact rational energies. *)
ClearAll[CanonicalSector,CanonicalMultiplicity,FixedNCanonicalReference];
CanonicalSector[{},n_Integer] := If[n==0,{{}},{}];
CanonicalSector[g_List,n_Integer?NonNegative,stat_String:"bose"] /; Length[g]>0 :=
 Flatten[Table[Prepend[#,k]& /@ CanonicalSector[Rest[g],n-k,stat],{k,0,If[stat=="fermi",Min[n,First[g]],n]}],1];
CanonicalSector[{},n_Integer,stat_String] := If[n==0,{{}},{}];
CanonicalMultiplicity["bose",g_,n_] := Binomial[g+n-1,n];
CanonicalMultiplicity["fermi",g_,n_] := Binomial[g,n];
CanonicalMultiplicity["boltzmann",g_,n_] := g^n/n!;
FixedNCanonicalReference[stat_String,energy_List,g_List,n_Integer,kT_] := Module[{sector,x,weights,z,p,mean,cov,eps,u,v},
 sector=CanonicalSector[g,n,stat];If[sector=={},Return[$Failed]];
 x=(energy-Min[energy])/kT;
 eps=Map[#.x&,sector];
 weights=MapThread[Times,{Map[Times@@MapThread[CanonicalMultiplicity[stat,#1,#2]&,{g,#}]&,sector],Exp[-eps]}];
 z=Total[weights];p=weights/z;
 mean=Total[MapThread[Times,{p,sector}]];
 cov=Total[MapThread[#1 Outer[Times,#2-mean,#2-mean]&,{p,sector}]];
 u=p.eps;v=p.(eps-u)^2;
 <|"RelativePartition"->z,"MeanOccupation"->mean,"CovarianceOccupation"->cov,"MeanEnergyOverKT"->u,"HeatCapacityOverKB"->v|>
];
