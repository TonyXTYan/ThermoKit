(* Independent ideal homogeneous continuum analytic polylog reference. *)
ClearAll[ContinuumF,ContinuumReference,ContinuumBose3CriticalReference];
ContinuumF["boltzmann",s_,eta_] := Exp[eta];
ContinuumF["bose",s_,eta_] := PolyLog[s,Exp[eta]];
ContinuumF["fermi",s_,eta_] := -PolyLog[s,-Exp[eta]];
ContinuumReference[stat_String,d_Integer,eta_] := Module[{s=d/2,n,p,r},
 n=ContinuumF[stat,s,eta];p=ContinuumF[stat,s+1,eta];r=ContinuumF[stat,s-1,eta];
 <|"DensityReduced"->n,"PressureReduced"->p,"EnergyDensityReduced"->s p,"EntropyDensityReduced"->(s+1)p-eta n,"NumberResponseReduced"->r|>
];
ContinuumBose3CriticalReference[] := <|"CriticalDensityReduced"->Zeta[3/2],"PressureReduced"->Zeta[5/2],"EnergyDensityReduced"->3/2 Zeta[5/2],"EntropyDensityReduced"->5/2 Zeta[5/2]|>;
