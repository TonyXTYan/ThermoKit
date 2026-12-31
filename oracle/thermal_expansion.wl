(* Independent exact symbolic identities; runtime unavailable locally. *)
ClearAll[t,f,u,r,a,b,tm,aa,cc,dd,z,t1,t2,E1,E2,e1,e2,e0,k,x,c];
d=(t-tm)^2(t+aa)/(cc(t+dd));
N0=Integrate[E1(e0+k z-e1),{z,-t1,0}]+Integrate[E2(e0+k z-e2),{z,0,t2}];
M0=Integrate[z E1(e0+k z-e1),{z,-t1,0}]+Integrate[z E2(e0+k z-e2),{z,0,t2}];
A=E1 t1+E2 t2;B=(E2 t2^2-E1 t1^2)/2;D0=(E1 t1^3+E2 t2^3)/3;
report=TestReport[{
 VerificationTest[FullSimplify[Integrate[a+b(t-r),{t,f,u}]-(u-f)(a+b((f+u)/2-r))],0],
 VerificationTest[Expand[(1+x)^2-1-2x],x^2],
 VerificationTest[Expand[(1+x)^3-1-3x],3x^2+x^3],
 VerificationTest[FullSimplify[D[d,t]/.t->tm,Assumptions->cc!=0&&tm+dd!=0],0],
 VerificationTest[FullSimplify[N0-(A e0+B k-E1 t1 e1-E2 t2 e2)],0],
 VerificationTest[FullSimplify[M0-(B e0+D0 k+E1 t1^2 e1/2-E2 t2^2 e2/2)],0],
 VerificationTest[FullSimplify[a x^2+b x^3+c x^4==x^2(c(x+b/(2c))^2+a-b^2/(4c)),Assumptions->c!=0],True]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
