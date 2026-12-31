(* Symbolic normalized uniform-bulk rotor identities, vendor runtime unrun. *)
ClearAll[v,dv,w,t,th,tc,H,K,I,pe,F,L,p,qh,qc,work,d,l,kdot,pdot,udot,ent];
p=t/v;qh=H(th-t);qc=K(tc-t);work=p dv w;d=F w^2;l=L w^2;
kdot=w((p-pe)dv-(F+L)w);pdot=pe dv w;udot=qh+qc-work;
ent=udot/t+dv w/v-qh/th-qc/tc+d/tc;
report=TestReport[{
 VerificationTest[Together[udot+kdot+pdot-(qh+qc-d-l)],0],
 VerificationTest[Together[kdot+pdot-(work-d-l)],0],
 VerificationTest[Together[ent-(H(th-t)^2/(th t)+K(tc-t)^2/(tc t)+d/tc)],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
