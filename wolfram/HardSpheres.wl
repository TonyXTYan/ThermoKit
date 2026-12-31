(* Exact reference only: arbitrary-precision/exact data, ideal isolated contact. *)
HardSpherePair[ma_,mb_,u_,v_,n_] := With[{j=-2 ((u-v).n)/(1/ma+1/mb)}, {u+j n/ma,v-j n/mb}];
HardSphereWall[L_,r_,m_,x_,v_,t_] := Module[{z=x-r+v t,w=L-2r,q,k,counts},
 q=Floor[z/w];If[Mod[z,w]==0&&v<0,q=q-1];
 k=If[v>0,Range[1,Floor[z/w]],If[v<0,Range[0,Ceiling[z/w],-1],{}]];
 counts={Count[Mod[k,2],0],Count[Mod[k,2],1]};
 {r+If[EvenQ[q],z-q w,(q+1)w-z],(-1)^q v,2m Abs[v] counts}];
