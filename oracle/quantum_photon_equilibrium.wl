(* Exact symbolic reference, source-only unless Wolfram runtime exists. *)
ClearAll[z,a,b,w1,w2,T,V0,V1,x,h,k,c];
centre=(w1 a+w2 b)/(w1+w2);
report=TestReport[{
 VerificationTest[Together[z D[-Log[1-z],z]-z/(1-z)],0],
 VerificationTest[Together[z D[Log[1+z],z]-z/(1+z)],0],
 VerificationTest[Together[z D[z/(1-z),z]-z/(1-z)^2],0],
 VerificationTest[Together[z D[z/(1+z),z]-z/(1+z)^2],0],
 VerificationTest[Together[w1(a-centre)^2+w2(b-centre)^2-w1 w2(a-b)^2/(w1+w2)],0],
 VerificationTest[Together[T^3(V0/V1)V1-T^3 V0],0],
 VerificationTest[Expand[D[a V0 T^4,T]-4 a V0 T^3],0],
 VerificationTest[FullSimplify[Integrate[x^3/(Exp[x]-1),{x,0,Infinity}]-Pi^4/15],0],
 VerificationTest[FullSimplify[Integrate[x^2/(Exp[x]-1),{x,0,Infinity}]-2 Zeta[3]],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
