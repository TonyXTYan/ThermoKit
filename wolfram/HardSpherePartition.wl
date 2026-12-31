(* Exact reference: a finite mass translating plane, no coupled contacts. *)
PartitionNormalPair[m_,mass_,v_List,q_] := Module[{j=-2 (First[v]-q)/(1/m+1/mass)},
 {ReplacePart[v,1->First[v]+j/m],q-j/mass,j}];
PartitionGap[side_,x_,q_,r_] := side (x-q)-r;
PartitionContactTime[side_,x_,q_,r_,v_,u_] := Module[{closing=-side(v-u),g=PartitionGap[side,x,q,r]},
 If[closing>0&&g>=0,g/closing,Missing["NoApproach"]]];
PartitionStop[m_,v_] := {-v,-2m v};
