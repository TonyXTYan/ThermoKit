(* Source-only exact rational reversible trajectory & path divergence oracle. *)
ClearAll[kl,step];
kl[p_,q_]:=Total[MapThread[If[#1==0,0,#1 Log[#1/#2]]&,{Flatten[p],Flatten[q]}]];
step[p_,P_]:=Module[{q=p.P,n=Length[p],f,r},
 f=Table[p[[i]] P[[i,j]],{i,n},{j,n}];r=Table[q[[j]] P[[j,i]],{i,n},{j,n}];
 {q,f,r,kl[f,r]}
];
P={{1/2,1/2},{1/4,3/4}};pi={1/3,2/3};
report=TestReport[{
 VerificationTest[step[{0,1},P][[1]],{1/4,3/4}],
 VerificationTest[step[pi,P][[4]],0],
 VerificationTest[Total[Flatten[step[{0,1},P][[2]]]],1],
 VerificationTest[Total[Flatten[step[{0,1},P][[3]]]],1],
 VerificationTest[FullSimplify[step[{0,1},P][[4]]-kl[{0,1},pi]+kl[step[{0,1},P][[1]],pi]],0],
 VerificationTest[FullSimplify[pi.P],pi]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
