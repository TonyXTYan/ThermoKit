(* Exact finite reference: zero-based state labels are converted to 1-based
   indices locally. User-supplied row weights and tickets remain integers. *)
MicrostateReference[rows_List, allowed_List, start_Integer, d_Integer, tickets_List, weights_List] :=
 Module[{n=Length[allowed], r, reached, component, flow, state=start+1, history, prob, pool, residual, current},
  If[! (1<=n<=64 && 1<=start+1<=n && TrueQ[allowed[[start+1]]] && 1<=d<=10^6 && Dimensions[rows]=={n,n} &&
      And@@Flatten[Map[IntegerQ[#]&&0<=#<=d&,rows,{2}]] &&
      And@@Table[Total[rows[[i]]]==If[allowed[[i]],d,0],{i,n}] &&
      And@@Flatten[Table[rows[[i,j]]==0||(allowed[[i]]&&allowed[[j]]),{i,n},{j,n}]] &&
      Length[weights]==n && Total[weights]>0 && And@@Table[IntegerQ[weights[[i]]]&&0<=weights[[i]]<=10^6&&(allowed[[i]]||weights[[i]]==0),{i,n}] &&
      Length[tickets]<=4096 && And@@Map[IntegerQ[#]&&0<=#<d&,tickets]),Return[$Failed]];
  r=Table[i==j||rows[[i,j]]>0,{i,n},{j,n}];
  Do[r[[i,j]]=r[[i,j]]||(r[[i,k]]&&r[[k,j]]),{k,n},{i,n},{j,n}];
  reached=Select[Range[n],TrueQ[r[[state,#]]]&];component=Select[reached,TrueQ[r[[#,state]]]&];
  flow=Table[weights[[i]] rows[[i,j]],{i,n},{j,n}];residual=Total[flow]-d weights;current=flow-Transpose[flow];
  history={state};prob=UnitVector[n,state];
  Do[prob=prob.(rows/d);pool=Accumulate[rows[[state]]];state=First[FirstPosition[pool,x_ /; x>ticket]];AppendTo[history,state],{ticket,tickets}];
  <|"Reachable"->(reached-1),"Communicating"->(component-1),"Residual"->residual,"Currents"->current,"History"->(history-1),"Distribution"->prob|>
 ]
SpinReference[field_,old_,moment_,kT_,rate_,time_,n_,m_] :=
 Module[{x=moment field/kT,a=1-Exp[-rate time],delta,w,q},
  delta=a(Tanh[x]-m);w=-moment(field-old)m n;q=-moment field delta n;
  <|"MeanSpin"->m+delta,"MeanSpinChange"->delta,"FlipUp"->a/(1+Exp[-2x]),"FlipDown"->a/(1+Exp[2x]),"WorkOn"->w,"HeatIn"->q,"DeltaEnergy"->w+q|>
 ]
