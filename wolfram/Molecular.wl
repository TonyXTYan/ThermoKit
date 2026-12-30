(* Exact real finite two-dimensional reference, not a floating event scheduler. *)
ClearAll[MolecularElasticContact,MolecularPairImpact,MolecularPlaneImpact,MolecularRealQ];
MolecularRealQ[x_]:=NumberQ[x]&&TrueQ[Im[x]==0];
MolecularElasticContact[ma_,mb_,u_,v_,n_] := Module[{j,un,vn},
 If[!TrueQ[ma>0&&mb>0&&VectorQ[u,MolecularRealQ]&&VectorQ[v,MolecularRealQ]&&VectorQ[n,MolecularRealQ]&&Length[u]==2&&Length[v]==2&&Length[n]==2&&n.n==1],Return[$Failed]];
 If[(u-v).n>=0,Return[{u,v,{0,0}}]];
 j=-2 ((u-v).n)/(1/ma+1/mb);un=u+j n/ma;vn=v-j n/mb;
 {un,vn,j n}];
MolecularPairImpact[x_,v_,r_,dt_] := Module[{a,b,c,d,t},
 If[!TrueQ[VectorQ[x,MolecularRealQ]&&VectorQ[v,MolecularRealQ]&&Length[x]==2&&Length[v]==2&&r>0&&dt>=0],Return[$Failed]];
 a=v.v;b=2 x.v;c=x.x-r^2;
 If[c<0,Return[$Failed]];If[b>=0||a==0,Return[Null]];
 If[c==0,Return[0]];
 d=b^2-4 a c;If[d<=0,Return[Null]];
 t=(-b-Sqrt[d])/(2 a);If[0<=t<=dt,t,Null]];
MolecularPlaneImpact[gap_,closing_,dt_] := If[!TrueQ[NumberQ[gap]&&NumberQ[closing]&&NumberQ[dt]&&gap>=0&&dt>=0],$Failed,If[closing<=0,Null,With[{t=gap/closing},If[t<=dt,t,Null]]]];
