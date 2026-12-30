(* Exact symbolic reference. Wolfram runtime unavailable locally. *)
ClearAll[u,z,a,b,t0,ta,C,p1,p2,k,t];
temp = t0 Exp[-z u]+b ta (1-Exp[-z u])/z;
du=C(b(ta-t0)-a t0)p1;
work=C a(t0 p1+b ta p2);
heat=C b((ta-t0)p1+a ta p2);
report=TestReport[{
 VerificationTest[FullSimplify[D[temp,u]+z temp-b ta,Assumptions->z!=0],0],
 VerificationTest[FullSimplify[(temp/.u->0)-t0,Assumptions->z!=0],0],
 VerificationTest[FullSimplify[du-heat+work],0],
 VerificationTest[FullSimplify[(heat/.b->0)],0],
 VerificationTest[FullSimplify[(work/.a->0)],0],
 VerificationTest[Limit[(1-Exp[-z])/z,z->0],1],
 VerificationTest[Limit[(z-1+Exp[-z])/z^2,z->0],1/2],
 VerificationTest[FullSimplify[k(ta-t)(1/t-1/ta)==k(ta-t)^2/(t ta),Assumptions->t>0&&ta>0],True],
 VerificationTest[FullSimplify[k(ta-t)^2/(t ta)>=0,Assumptions->k>=0&&t>0&&ta>0],True]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
