(* Exact/arbitrary-precision reference for supplied uniforms and heat ledger. *)
ThermalOutgoingVelocity[m_,kt_,wall_Integer,uniforms_List] := Module[{k=Quotient[wall,2]+1,side=(-1)^wall,t,sigma,rad,phi,v},
 t=DeleteCases[Range[3],k];sigma=Sqrt[kt/m];rad=sigma Sqrt[-2 Log[uniforms[[2]]]];phi=2 Pi uniforms[[3]];v={0,0,0};
 v[[k]]=side sigma Sqrt[-2 Log[uniforms[[1]]]];v[[t[[1]]]]=rad Cos[phi];v[[t[[2]]]]=rad Sin[phi];v];
ThermalWallLedger[m_,incoming_List,outgoing_List,wall_Integer] :=
 {m/2 (outgoing.outgoing-incoming.incoming),m (outgoing-incoming),(-1)^wall m (outgoing[[Quotient[wall,2]+1]]-incoming[[Quotient[wall,2]+1]])};
