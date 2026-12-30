(* Independent exact isolated centre-plane test and analytic Maxwell reference. *)
ClearAll[EffusionEscapeTime,EffusionFlux,EffusionMeanEnergy,EffusionSpeedCDF2D];
EffusionEscapeTime[{x_,y_},{vx_,vy_},width_,{lo_,hi_},r_,dt_] :=
 Module[{t},If[!TrueQ[width>0&&0<lo<hi&&r>0&&dt>=0&&x<=width],Return[$Failed]];
 If[!TrueQ[vx>0],Return[Null]];t=(width-x)/vx;
 If[TrueQ[0<=t<=dt&&lo+r<y+vy t<hi-r],t,Null]];
EffusionFlux[n_,kt_,m_] := If[TrueQ[n>=0&&kt>=0&&m>0],n Sqrt[kt/(2 Pi m)],$Failed];
EffusionMeanEnergy[d_,kt_] := If[TrueQ[MemberQ[{2,3},d]&&kt>=0],(d+1) kt/2,$Failed];
EffusionSpeedCDF2D[z_] := If[TrueQ[z>=0],Erf[z/Sqrt[2]]-Sqrt[2/Pi] z Exp[-z^2/2],$Failed];
