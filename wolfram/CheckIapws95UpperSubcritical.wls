(* Symbolic bounded upper-subcritical Jacobian and latent residual reference.
   Complete EOS numerical coefficients already verified in CheckIapws95Water. *)
ClearAll[l,v,kl,kv,fp,fg,ps,gs,hl,hv,sl,sv,gl,gv,T,dl,dv];
dl=(-fp+v fg)/((l-v) kl);dv=(-fp+l fg)/((l-v) kv);
report=TestReport[{
 VerificationTest[Together[l kl dl-v kv dv+fp],0],
 VerificationTest[Together[kl dl-kv dv+fg],0],
 VerificationTest[FullSimplify[Abs[dl]<=(ps+v gs)/((l-v) kl),
   Assumptions->Element[{l,v,kl,fp,fg,ps,gs},Reals]&&l>v>0&&kl>0&&-ps<=fp<=ps&&-gs<=fg<=gs],True],
 VerificationTest[FullSimplify[Abs[dv]<=(ps+l gs)/((l-v) kv),
   Assumptions->Element[{l,v,kv,fp,fg,ps,gs},Reals]&&l>v>0&&kv>0&&-ps<=fp<=ps&&-gs<=fg<=gs],True],
 VerificationTest[Expand[(hv-hl-T(sv-sl))/.{hv->gv+T sv,hl->gl+T sl}],gv-gl]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
