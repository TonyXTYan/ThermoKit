(* Independent exact rational normalized specular reference, no real apparatus. *)
ClearAll[VirtualPhotonAxisReference,VirtualPhotonPlanckNumberReference];
VirtualPhotonAxisReference[L_,x_,v_,t_] := Module[{first,remain,n=0,p=x,u=v,far=0,near=0,minus=0,plus=0},
 If[(v>0&&x==L)||(v<0&&x==0),Return[$Failed]];
 If[v==0||t==0,Return[{x,v,0,0}]];
 first=If[v>0,(L-x)/v,-x/v];
 If[t<first,Return[{x+v t,v,0,0}]];
 remain=t-first;n=1+Floor[remain Abs[v]/L];remain=remain-(n-1)L/Abs[v];
 far=Ceiling[n/2];near=Floor[n/2];{minus,plus}=If[v>0,{near,far},{far,near}];
 u=(-1)^n v;p=If[u>0,Abs[u]remain,L-Abs[u]remain];
 {p,u,minus,plus}
];
VirtualPhotonPlanckNumberReference[kmax_Integer,u_List] := Module[{w,c,k},
 w=Table[1/k^3,{k,1,kmax}];c=Accumulate[w]/Total[w];
 k=First@FirstPosition[c,z_/;u[[1]]<z];
 {k,-Total[Log /@ Rest[u]]/k,3 Total[w/Range[kmax]]/Total[w]}
];
