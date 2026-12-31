(* Exact symbolic reference; source-only unless a Wolfram runtime is available. *)
ClearAll[x,g,m,r,n,R,T,f,k,l,variance,kB,cap,e1,e2];
u=Integrate[-3 g m^2 x^4/r,{x,0,1}];
kin=-u/2;energy=kin+u;
p=Exp[-m g Integrate[1/(T-l x),x]/R];
report=TestReport[{
 VerificationTest[Together[u+3 g m^2/(5 r)],0],
 VerificationTest[Together[energy+kin],0],
 VerificationTest[Together[(energy/.r->r/(1+f))-energy-energy f],0],
 VerificationTest[FullSimplify[D[p,x]+p m g/(R(T-l x))],0],
 VerificationTest[Together[k(-m g/(R(T-l x)))-(-l/(T-l x))-(l-k m g/R)/(T-l x)],0],
 VerificationTest[Together[e2-e1+cap((-e2/cap)-(-e1/cap))],0],
 VerificationTest[Together[variance/(kB T^2) kB T^2-variance],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
