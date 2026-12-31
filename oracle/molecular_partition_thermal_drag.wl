(* Source-only exact model identities, no hardware or loop claim. *)
ClearAll[m,M,v,q,r,f,com,nv,nq,mu];
com=(m v+M q)/(m+M);nv=com+M r/(m+M);nq=com-m r/(m+M);mu=m M/(m+M);
report=TestReport[{
 VerificationTest[Together[nv-nq-r],0],
 VerificationTest[Together[m(nv-v)+M(nq-q)],0],
 VerificationTest[Together[(m(nv^2-v^2)+M(nq^2-q^2))/2-mu(r^2-(v-q)^2)/2],0],
 VerificationTest[FullSimplify[(m(nv^2-v^2)+M(nq^2-q^2))/2/.r->-(v-q)],0],
 VerificationTest[Expand[M(v f)^2/2+M v^2(1-f^2)/2-M v^2/2],0],
 VerificationTest[Expand[M(v f-v)-M v(f-1)],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
