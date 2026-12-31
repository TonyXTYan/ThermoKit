(* Source-only lever-rule oracle: input independent EOS endpoints, not an
   alternative water EOS or solved phase classifier. *)
ClearAll[mix,qualityReference];
mix[a_,b_,x_]:=(1-x)a+x b;
qualityReference[a_List,b_List,p_,t_,x_,m_]:=Module[{v,u,s,h,g},
 {v,u,s}=mix[a,b,x];h=u+p v;g=h-t s;
 {v,u,h,s,g,x b[[1]]/v,1/v,m v,m u,m h,m s,m(1-x),m x}
];
report=TestReport[{
 VerificationTest[qualityReference[{1,2,3},{2,8,4},2,3,1/4,4],
 {5/4,7/2,6,13/4,-15/4,2/5,4/5,5,14,24,13,3,1}],
 VerificationTest[FullSimplify[(mix[a,b,x]-a)/(b-a),b!=a],x],
 VerificationTest[Expand[mix[u1+p v1,u2+p v2,x]-mix[u1,u2,x]-p mix[v1,v2,x]],0],
 VerificationTest[Expand[mix[h1-t s1,h2-t s2,x]-mix[h1,h2,x]+t mix[s1,s2,x]],0],
 VerificationTest[Expand[mix[1,1,x]],1]
}];
Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
