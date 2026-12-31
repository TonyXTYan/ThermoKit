(* Independent exact count and 300-digit bounded signed beta reference.
   All energy units are a fixed positive level gap. *)
ClearAll[SpinMicrocanonicalReference,SpinExchangeReference,BoundedCanonicalBetaReference,spinDifferences];
spinDifferences[a_List,k_Integer] := Module[{n=Length[a]-1},
 {If[k<n,N[Log[a[[k+2]]/a[[k+1]]],300],Null],
  If[k>0,N[Log[a[[k+1]]/a[[k]]],300],Null],
  If[0<k<n,N[Log[a[[k+2]]/a[[k]]]/2,300],Null]}
];
SpinMicrocanonicalReference[n_Integer,k_Integer] := Module[{row,vol,total},
 If[!TrueQ[1<=n<=120&&0<=k<=n],Return[$Failed]];
 row=Table[Binomial[n,j],{j,0,n}];vol=Accumulate[row];total=2^n;
 {row[[k+1]],vol[[k+1]],total,total-vol[[k+1]],N[Log[row[[k+1]]],300],N[Log[vol[[k+1]]],300],N[Log[total/vol[[k+1]]],300],spinDifferences[row,k],spinDifferences[vol,k]}
];
SpinExchangeReference[n_Integer,m_Integer,k_Integer] := Module[{lo,hi,w,den,states,mean,var,modes},
 If[!TrueQ[n>=1&&m>=1&&n+m<=120&&0<=k<=n+m],Return[$Failed]];
 lo=Max[0,k-m];hi=Min[n,k];states=Range[lo,hi];w=Map[Binomial[n,#]Binomial[m,k-#]&,states];den=Binomial[n+m,k];
 modes=Pick[states,Map[#==Max[w]&,w],True];mean=Total[states w]/den;var=Total[w (states-mean)^2]/den;
 {den,Total[w],lo,hi,w,modes,mean,var}
];
BoundedCanonicalBetaReference[n_Integer,bb_?NumericQ] := Module[{b,p,q,u,v,L,r,tail,s,d},
 b=N[Rationalize[bb,0],300];
 If[!TrueQ[1<=n<=120&&-100<=b<=100&&(b==0||Abs[b]>=10^-100)],Return[$Failed]];
 p=1/(1+Exp[b]);q=1/(1+Exp[-b]);u=n(p-1/2);v=n p q;L=n Log[2 Cosh[b/2]];r=n Log[Cosh[b/2]];tail=n Log[1+Exp[-Abs[b]]];s=-n(p Log[p]+q Log[q]);d=n Log[2]-s;
 {p,q,Log[p],Log[q],n p,n q,u,v,L,r,tail,s,d,b^2 v,If[b==0,Null,-L/b]}
];
