(* Exact finite symbolic reference. Vendor runtime not assumed. *)
ClearAll[a,b,q,x,y,h,p,r,metropolis];
metropolis[w_,v_,q_] := q Min[1,v/w];
report=TestReport[{
 VerificationTest[FullSimplify[a metropolis[a,b,q]-b metropolis[b,a,q],Assumptions->a>0&&b>0&&q>0],0],
 VerificationTest[FullSimplify[(h+(1-h)p)-(h+(1-h)r)-(1-h)(p-r)],0],
 VerificationTest[Together[x/(x+y)+y/(x+y)],1],
 VerificationTest[metropolis[3,2,1/6],1/9],
 VerificationTest[metropolis[2,3,1/6],1/6]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
