(* Analytic reference; vendor runtime not assumed. *)
ClearAll[s,c,b,j,r,t,k,d,ts,tb,entropy,transfer];
transfer[s_,c_,b_,r_,t_] := With[{k=-s-1/c}, (1-b) If[k==0,r t,(Exp[r t k]-1)/k]];
ts=1-s j;tb=b+j/c;entropy=s Log[ts]+c Log[tb];
report=TestReport[{
 VerificationTest[FullSimplify[D[entropy,j]-(ts-tb)/(ts tb), Assumptions->s^2==1&&c>0&&ts>0&&tb>0],0],
 VerificationTest[Together[ts-tb-(1-b+(-s-1/c)j)],0],
 VerificationTest[FullSimplify[s(ts-1)+c(tb-b),Assumptions->s^2==1&&c>0],0],
 VerificationTest[transfer[-1,1,9/10,1/5,5],1/10],
 VerificationTest[FullSimplify[transfer[1,2,9/10,1/5,5]],(1-Exp[-3/2])/15]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
