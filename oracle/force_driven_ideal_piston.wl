(* Symbolic ODE first/second-law identities; source only. *)
ClearAll[v,w,t,m,p,k,d,h,ta,q,work,loss,acc,du,dk,dp,s];
q=h(ta-t);work=t w/v;loss=d w^2;acc=(t/v-p-k(v-1)-d w)/m;
du=q-work;dk=m w acc;dp=(p+k(v-1))w;s=du/t+w/v-q/ta+loss/ta;
report=TestReport[{
 VerificationTest[Together[du+dk+dp-q+loss],0],
 VerificationTest[Together[dk+dp-work+loss],0],
 VerificationTest[Together[s-h(ta-t)^2/(ta t)-loss/ta],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
