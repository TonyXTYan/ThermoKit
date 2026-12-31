(* Independent finite exact/symbolic reference; not a numerical runtime port. *)
ClearAll[HardWallSpectrumReference,HardWallPartitionReference];
HardWallSpectrumReference[w_List,c_List,spin_Integer] := Module[{modes,shells,ground,first},
 modes=Tuples[Range /@ c];shells=SortBy[Normal[Counts[(w.(#^2)& /@ modes)]],First];
 ground=Total[w];first=ground+Min[w ((c+1)^2-1)];
 <|"Shells"->({First[#],spin Last[#]}& /@ shells),"CompleteThrough"->first-1,"Total"->spin Length[modes]|>
];
HardWallPartitionReference[w_List,c_List,spin_Integer,tau_] := Module[{modes,e,p,z,mu,v,lo,hi,axis},
 modes=Tuples[Range /@ c];e=(w.(#^2)& /@ modes)-Total[w];p=Exp[-e/tau];z=Total[p];mu=p.e/z;v=p.(e-mu)^2/z;
 axis=MapThread[Sum[Exp[-#1 (n^2-1)/tau],{n,1,#2}]&,{w,c}];
 lo=MapThread[Exp[-#1 ((#2+1)^2-1)/tau]&,{w,c}];
 hi=MapThread[Exp[-#1 ((#2+1)^2-1)/tau]/(1-Exp[-#1 (2#2+3)/tau])&,{w,c}];
 <|"ShiftedPartition"->spin z,"MeanIndexAboveGround"->mu,"HeatCapacityOverKB"->v/tau^2,
 "OmittedRatioLower"->(Times@@(1+lo/axis))-1,"OmittedRatioUpper"->(Times@@(1+hi/axis))-1|>
];
