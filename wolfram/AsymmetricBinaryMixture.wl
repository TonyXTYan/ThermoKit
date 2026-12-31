(* Independent high-precision reference for bounded reduced binary model.
   Source-only vendor Wolfram; no floating-point certification. *)
ClearAll[AsymmetricBinaryStateReference,AsymmetricBinodalReference,abRoot];
abRoot[f_,left_,right_,inc_] := Module[{lo=left,hi=right,l,r,m,v},
 l=f[lo];r=f[hi];If[l==0,Return[lo]];If[r==0,Return[hi]];
 If[!TrueQ[If[inc,l<0&&r>0,l>0&&r<0]],Return[$Failed]];
 Do[m=(lo+hi)/2;v=f[m];If[v==0,lo=m;hi=m;Break[]];
  If[TrueQ[(v>0)==inc],hi=m,lo=m],{160}];(lo+hi)/2
];
AsymmetricBinaryStateReference[xx_?NumericQ,cc_?NumericQ,aa_?NumericQ] := Module[
 {x,c,a,g,s,cur,ma,mb},
 {x,c,a}=N[Map[Rationalize[#,0]&,{xx,cc,aa}],160];
 If[!TrueQ[0<=x<=1&&-4<=c<=8&&-2<=a<=2&&(x==0||x>=10^-100)&&(c==0||Abs[c]>=10^-100)&&(a==0||Abs[a]>=10^-100)],Return[$Failed]];
 If[x==0,Return[{0,Null,0,Null,Null,0,0,1}]];If[x==1,Return[{0,0,Null,Null,Null,0,1,0}]];
 g=x Log[x]+(1-x)Log[1-x]+c x(1-x)+a x(1-x)(2x-1);
 s=Log[x/(1-x)]+c(1-2x)+a(6x(1-x)-1);
 cur=1/x+1/(1-x)-2c+6a(1-2x);
 ma=g+(1-x)s;mb=g-x s;
 {g,ma,mb,s,cur,a x(1-x)(2x-1),Exp[ma],Exp[mb]}
];
AsymmetricBinodalReference[cc_?NumericQ,aa_?NumericQ] := Module[
 {c,a,e=2^-40,min,cur,crit,sl,sr,lo,hi,p,q,gp,gpp,g3,muB,phases,balance,s},
 {c,a}=N[Map[Rationalize[#,0]&,{cc,aa}],160];
 If[!TrueQ[-4<=c<=8&&-2<=a<=2&&(c==0||Abs[c]>=10^-100)&&(a==0||Abs[a]>=10^-100)],Return[$Failed]];
 gp[x_]:=Log[x/(1-x)]+c(1-2x)+a(6x(1-x)-1);
 gpp[x_]:=1/x+1/(1-x)-2c+6a(1-2x);
 g3[x_]:=-1/x^2+1/(1-x)^2-12a;
 muB[x_]:=Log[1-x]+c x^2+a x^2(4x-3);
 min=abRoot[g3,e,1-e,True];If[min===$Failed,Return[$Failed]];
 cur=gpp[min];crit=10^-7(1+Abs[c]+Abs[a]);
 If[Abs[cur]<=crit,Return[{"critical-unresolved",min,cur}]];
 If[cur>0,Return[{"single-phase",min,cur}]];
 sl=abRoot[gpp,e,min,False];sr=abRoot[gpp,min,1-e,True];
 If[sl===$Failed||sr===$Failed,Return[$Failed]];
 lo=gp[sr];hi=gp[sl];
 phases[s_]:={abRoot[Function[x,gp[x]-s],e,sl,True],abRoot[Function[x,gp[x]-s],sr,1-e,True]};
 balance[s_]:=Module[{v=phases[s]},If[MemberQ[v,$Failed],Indeterminate,muB[v[[2]]]-muB[v[[1]]]]];
 s=abRoot[balance,lo,hi,False];If[s===$Failed,Return[$Failed]];{p,q}=phases[s];
 If[!TrueQ[e<p<sl<min<sr<q<1-e],Return[$Failed]];
 {"coexistence",min,cur,sl,sr,p,q,s}
];
