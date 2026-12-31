(* Independent exact/arbitrary-precision finite support reference. *)
SyntheticTokenSupport[logits_List,t_,k_Integer,p_] := Module[{rank,w,c,kept,all,prob,h},
 rank=SortBy[Range[Length[logits]],{-logits[[#]],#}&];
 w=Exp[(logits[[rank]]-Max[logits])/t];
 c=If[p==1,k,First[Select[Range[k],Total[Take[w,#]]>=p Total[Take[w,k]]&]]];
 kept=Total[Take[w,c]];all=Total[w];prob=Take[w,c]/kept;
 h=-Total[prob Log[prob]];
 {Take[rank,c]-1,prob,h,Log[kept/all],-Log[kept/all]}];
