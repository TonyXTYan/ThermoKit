(* Vendor-source-only independent liquid pressure and moist ideal root. *)
a={-785951783,184408259,-1178664970,2268074110,-1596187190,180122502}/10^8;b={1,3/2,3,7/2,4,15/2};
tc=647096/1000;tt=27316/100;pc=22064000;
sat[t_?NumericQ]:=pc Exp[tc/t Total[a(1-t/tc)^b]];
ClearAll[reference];
reference[t_,p_,rh_]:=Module[{e,x,w,q,r,cp,k,dew,lcl},
 e=rh sat[t];x=e/p;w=(28705/100)/(46151805/100000) x/(1-x);q=w/(1+w);
 r=28705/100+q(46151805/100000-28705/100);cp=1005+q(1850-1005);k=r/cp;
 If[rh==0,Return[{q,r,k,None,None}]];
 If[rh==1,Return[{q,r,k,t,t}]];
 dew=If[e<sat[N[tt,60]],None,T/.FindRoot[sat[T]==e,{T,N[tt,60],t},WorkingPrecision->60]];
 lcl=If[x p (tt/t)^(1/k)<sat[N[tt,60]],None,T/.FindRoot[x p(T/t)^(1/k)==sat[T],{T,N[tt,60],t},WorkingPrecision->60]];
 {q,r,k,dew,lcl}
];
report=TestReport[{
 VerificationTest[reference[N[300,60],N[100000,60],0][[4]],None],
 VerificationTest[reference[N[300,60],N[100000,60],1][[5]],N[300,60]],
 VerificationTest[Abs[reference[N[300,60],N[100000,60],1/2][[4]]-288.7115491208115]<10^-7,True],
 VerificationTest[Abs[reference[N[300,60],N[100000,60],1/2][[5]]-286.1503394882155]<10^-7,True]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
