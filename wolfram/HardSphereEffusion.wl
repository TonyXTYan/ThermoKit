(* Exact/reference static rectangular opening and isolated reflection. *)
EffusionCrossTime[w_,x_,vx_] := (w-x)/vx;
EffusionCrossClearance[w_,x_List,v_List,r_,a_List] := Module[{t=EffusionCrossTime[w,x[[1]],v[[1]]],y,z},
 y=x[[2]]+t v[[2]];z=x[[3]]+t v[[3]];
 {y-a[[1]]-r,a[[2]]-y-r,z-a[[3]]-r,a[[4]]-z-r}];
EffusionReflect[v_List,n_List] := v-2 (v.n)n;
EffusionRetire[records_List,ids_List] := {Select[records,!MemberQ[ids,First[#]]&],Select[records,MemberQ[ids,First[#]]&]};
