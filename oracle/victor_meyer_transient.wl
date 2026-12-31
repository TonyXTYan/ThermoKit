(* Source-only symbolic exact chain; no real apparatus or rate claim. *)
ClearAll[x,y,c,l,t,Cc,Vv,Aa,T0,Th,n,bg,sig,a,b,step];
Cc=Exp[-x t];Vv=x (Exp[-x t]-Exp[-y t])/(y-x);Aa=1-Cc-Vv;
step[{u_,v_,w_},a_,b_]:={(1-a)u,(1-b)v+a u,w+b v};
report=TestReport[{
 VerificationTest[FullSimplify[D[Cc,t]+x Cc],0],
 VerificationTest[FullSimplify[D[Vv,t]-x Cc+y Vv],0],
 VerificationTest[FullSimplify[D[Aa,t]-y Vv],0],
 VerificationTest[FullSimplify[Limit[Vv,y->x]-x t Exp[-x t]],0],
 VerificationTest[Together[Cc+Vv+Aa c/(c+l)+Aa l/(c+l)],1],
 VerificationTest[Together[Total[step[{u,v,w},a,b]]],u+v+w],
 VerificationTest[Nest[step[#,1/2,1/2]&,{1,0,0},2],{1/4,1/2,1/4}],
 VerificationTest[Together[n T0/Th+n (Th-T0)/Th],n],
 VerificationTest[Expand[sig+bg-bg],sig]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
