(* Independent high-precision homogeneous reduced vdW reference.
   Vendor Wolfram source only; no numerical global phase certificate. *)
ClearAll[ReducedVdwPotentialReference,ReducedVdwCoexistenceReference];
ReducedVdwPotentialReference[tt_?NumericQ,vv_?NumericQ,nn_?NumericQ,cc_?NumericQ] := Module[
 {t,v,n,c,z=8/3,d,s,p,pt,pv,sv,u,f,mu,vol,ts,tv,tn,mut,UH,FH,UG,FG,schur,stable},
 {t,v,n,c}=N[Map[Rationalize[#,0]&,{tt,vv,nn,cc}],120];
 If[!TrueQ[.8<=t<=5&&.34<=v<=20&&.001<=n<=10^6&&.5<=c<=10],Return[$Failed]];
 d=3v-1;s=c Log[t]+Log[d/2];p=8t/d-3/v^2;pt=8/d;pv=6/v^3-24t/d^2;sv=3/d;
 u=z c t-3/v;f=u-z t s;mu=f+p v;vol=n v;
 ts=t/(n c);tv=-t sv/(n c);tn=t(v sv-s)/(n c);mut=-z s+v pt;
 UH={{z ts,z tv,z tn},{z tv,-pv/n-pt tv,v pv/n-pt tn},{z tn,v pv/n-pt tn,mut tn-v^2 pv/n}};
 FH={{-z n c/t,-pt,mut},{-pt,-pv/n,v pv/n},{mut,v pv/n,-v^2 pv/n}};
 UG={z t,-p,mu};FG={-z n s,-p,mu};
 schur[m_]:=Table[Which[i==2&&j==2,-1/m[[2,2]],i==2,-m[[2,j]]/m[[2,2]],j==2,-m[[2,i]]/m[[2,2]],True,m[[i,j]]-m[[i,2]]m[[2,j]]/m[[2,2]]],{i,3},{j,3}];
 stable=TrueQ[pv<0&&-pv>10^-6(6/v^3+24t/d^2)];
 <|"p"->p,"pT"->pt,"pV"->pv,"S"->n s,"U"->n u,"F"->n f,"H"->n(u+p v),"G"->n mu,"UGradient"->UG,"FGradient"->FG,"UHessian"->UH,"FHessian"->FH,
   "HHessian"->If[stable,schur[UH],Null],"GHessian"->If[stable,schur[FH],Null]|>
];
ReducedVdwCoexistenceReference[tt_?NumericQ,ll_?NumericQ,rr_?NumericQ,pp_?NumericQ] := Module[{t,l,r,p,z=8/3,ds,pr},
 {t,l,r,p}=N[Map[Rationalize[#,0]&,{tt,ll,rr,pp}],120];
 If[!TrueQ[.8<=t<1&&.34<=l<1<r<=20&&0<=p<=20],Return[$Failed]];
 ds=Log[(3r-1)/(3l-1)];pr[v_]:=8t/(3v-1)-3/v^2;
 {pr[l]-p,pr[r]-p,-z t ds+3(1/l-1/r)+p(r-l),ds,z t ds,z ds/(r-l)}
];
