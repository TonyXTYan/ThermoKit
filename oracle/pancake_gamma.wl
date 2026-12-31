(* Exact symbolic reference; the new source is not part of the Mathics runtime gate. *)
ClearAll[a,h,c,s,d,ann,p,n,r,vh,vc,th,tc,bh,bc,t,CV,p1,p2,w,qh,qc,entropy];
mean=t*p1+(bh*th+bc*tc)*p2;
work=CV*a*mean;
heatH=CV*bh*((th-t)*p1+(a*th+bc*(th-tc))*p2);
heatC=CV*bc*((tc-t)*p1+(a*tc+bh*(tc-th))*p2);
deltaU=CV*(bh*(th-t)+bc*(tc-t)-a*t)*p1;
pressure=n*r/(vh/th+vc/tc);
report=TestReport[{
 VerificationTest[Expand[a*(h+s*d)+a*(c+s*(1-d))+ann+p-a*(h+c+s)-ann-p],0],
 VerificationTest[Together[pressure*vh/(r*th)+pressure*vc/(r*tc)-n],0],
 VerificationTest[Expand[deltaU-heatH-heatC+work],0],
 VerificationTest[Together[qh+qc-((1-tc/th)*qh-tc*(-qh/th-qc/tc))],0],
 VerificationTest[Together[bh*(th-t)*(1/t-1/th)-bh*(th-t)^2/(t*th)],0]
}];
Print[report];
If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
