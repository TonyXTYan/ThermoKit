(* Source-only independent polylog intrinsic two-band reference. *)
ClearAll[fermi,neutral];
fermi[s_,eta_?NumericQ]:=Re[-PolyLog[s,-Exp[eta]]];
neutral[g_,mc_,mv_,gc_,gv_]:=Module[{nc=gc mc^(3/2),nv=gv mv^(3/2),z,mb},
 mb=Log[nv/nc]/2;
 If[TrueQ[gc^2 mc^3==gv^2 mv^3],Return[0]];
 z/.FindRoot[Log[nc fermi[3/2,z-g/2]]-Log[nv fermi[3/2,-z-g/2]]==0,{z,N[mb,60]},WorkingPrecision->60]
];
report=TestReport[{
 VerificationTest[neutral[40,4,1,1,8],0],
 VerificationTest[neutral[10,9/16,1,64,27],0],
 VerificationTest[Abs[neutral[40,1,4,2,2]+neutral[40,4,1,2,2]]<10^-45,True],
 VerificationTest[neutral[10,1,4,2,2]>0,True],
 VerificationTest[FullSimplify[1/(1+Exp[t])+1/(1+Exp[-t])],1]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
