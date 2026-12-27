(* Run with wolframscript -file or mathics -q -f. THERMO_FIELDS_INPUT
   names the input-only file. Each row is an integer selector (15-31)
   followed by its exact binary64 ratios. Comparison is external. *)
$IterationLimit = 1000000;
Get[FileNameJoin[{DirectoryName[$InputFileName],"ThermalFields.wl"}]];
assertions = 0;
fail[name_] := (Print["FIELDS failure  ",name]; Quit[1]);
check[name_,ok_] := If[TrueQ[ok],assertions++,fail[name]];
zero[name_,expr_] := check[name,Simplify[Together[expr]] === 0];
near[name_,expr_] := check[name,Max[Abs[N[Flatten[{expr}],35]]] < 10^-25];
model = ThermoKit`ThermalFields`ThermalFieldResult;

(* E1. Put r = exp(-beta gap), v = exp(i gap t). Continuing the
   Heisenberg operator by i beta multiplies v by r. *)
flip[v_] := {{0,1/v},{v,0}};
gibbs = DiagonalMatrix[{1,r}]/(1+r);
zero["E1 order reversal",Tr[gibbs.flip[1].flip[v r]]-Tr[gibbs.flip[v].flip[1]]];
near["E1 central line",model[15,{3,2,1,3/2}][[{3,4}]]-
  {2 Exp[-3] Cos[2]/(1+Exp[-6]),0}];

(* E2. Minus the derivative of relative entropy with respect to p is
   the affinity. Verify the rates and the entropy balance off equilibrium. *)
cost = p Log[p/q]+(1-p) Log[(1-p)/(1-q)];
zero["E2 entropy slope",D[cost,p]-Log[p/q]+Log[(1-p)/(1-q)]];
rates = model[16,{2,1,3,4/5}];
near["E2 detailed balance",rates[[2]] Exp[2]-rates[[3]]];
near["E2 entropy production",rates[[8]]+rates[[6]] (2+Log[4])];

(* E3. Apply both Lindblad jumps and the Hamiltonian commutator to a
   general qubit to recover the two distinct decay rates. *)
rho = {{1-p,x+I y},{x-I y,p}};
ham = DiagonalMatrix[{0,gap}];
raise = {{0,0},{1,0}};
jump[l_] := l.rho.Transpose[l]-(Transpose[l].l.rho+rho.Transpose[l].l)/2;
drho = -I (ham.rho-rho.ham)+up jump[raise]+down jump[Transpose[raise]];
zero["E3 trace preservation",Tr[drho]];
zero["E3 population",drho[[2,2]]-(up (1-p)-down p)];
zero["E3 coherence",drho[[1,2]]-(I gap-(up+down)/2) (x+I y)];

(* E4. Compare the dissipative part of the retarded response with the
   commutator and test both sides of the removable zero-frequency pole. *)
spec = model[18,{2,3,1/2,-1}];
near["E4 spectrum",spec[[3]]-spec[[4]]-2 spec[[2]]];
near["E4 reversal",spec[[4]]-Exp[2] spec[[3]]];
near["E4 static limit",model[18,{2,3,1/2,10^-60}][[{3,4}]]-1/162];

(* K1. On-shell boost and Jacobian. Write ch,sh for the two hyperbolic
   functions and use ch^2-sh^2=1 when evaluating the invariant mass. *)
en = Sqrt[m^2+px^2+pt^2];
zero["K1 measure",en D[px ch-en sh,px]-(en ch-px sh)];
zero["K1 mass shell",(en ch-px sh)^2-(px ch-en sh)^2-(m^2+pt^2) (ch^2-sh^2)];
near["K1 null ray",model[19,{0,1,0,60,90,1,0}][[2]] Exp[90]-1];
near["K1 slow boost",model[19,{1,0,0,0,10^-80,1,1}][[3]] 10^80+1];
fast = model[19,{1,10^40,0,92,92,1,1}];
near["K1 fast boost",{fast[[7]]+fast[[4]]-1,fast[[8]]-Exp[1-fast[[4]]]}];
(* Supply machine numbers to the public function. Independently compute
   the rest energy with the binary64 values of 10^-8 and sinh(1/4). *)
small = 3022314549036573/2^78;
drift = 2275329471692929/2^53;
Do[
  {px0,pt0,y0} = row;
  rest = Sqrt[1+px0^2+pt0^2] Cosh[y0]-px0 Sinh[y0];
  logWeight = model[19,N[{1,px0,pt0,y0,0,2 10^16,1}]][[7]];
  near["K1 cold gas",logWeight/N[2 10^16 (1-rest),100]-1],
  {row,{{small,0,0},{drift,0,1/4},{0,small,0}}}];

(* K2. Form T from the four-velocity, then contract in a moving frame.
   The rational parameter v = exp(rapidity) keeps the algebra exact. *)
metric = DiagonalMatrix[{1,-1,-1,-1}];
vel = {v+1/v,v-1/v,0,0}/2;
mixed = ((e+p) Outer[Times,vel,vel]-p metric).metric;
zero["K2 trace",Tr[mixed]-e+3 p];
zero["K2 norm",Tr[mixed.mixed]-e^2-3 p^2];
near["K2 rapid flow",model[20,{1,3,1,60}][[{7,8}]]-{0,12}];

(* K3. The common transfer z conserves number and both components of
   momentum. Differentiate the discrete entropy along this channel. *)
beams = {a-z,b-z,c+z,d+z};
zero["K3 product imbalance",beams[[1]] beams[[2]]-beams[[3]] beams[[4]]-
  (a b-c d-z Total[beams])];
zero["K3 entropy slope",(D[-Total[beams Log[beams]],z] /. z->0)-
  Log[a]-Log[b]+Log[c]+Log[d]];
zero["K3 momentum",beams.{1,-1,I,-I}-(a-b+I (c-d))];

(* K4. Differentiate the two mode partition functions and check the
   variance as a susceptibility. Resolve an exponentially dilute hole gas. *)
Do[
  occ = 1/(Exp[x]-s);
  zero["K4 mean",D[-s Log[1-s Exp[-x]],x]+occ];
  zero["K4 variance",D[occ,x]+occ (1+s occ)],
  {s,{1,-1}}];
near["K4 Fermi holes",model[22,{1,0,1,301,-1}][[5]] Exp[300]-301];
near["K4 soft bosons",model[22,{2,10^-65,1,2,1}][[2]] 10^-130-4];

(* F1. Jump conditions follow from the equal-time canonical brackets. *)
left = model[23,{2,3,-2,0}];
right = model[23,{2,3,-2,2}];
near["F1 periodicity",left[[1]]-right[[1]]];
near["F1 derivative jump",left[[2]]-right[[2]]+1];
near["F1 fermion jump",left[[3]]+right[[3]]+1];

(* F2. Evaluate the two exponential primitives between 0 and beta.
   Here r is exp(-beta times the mode energy). Periodic phases close
   with +1, antiperiodic phases with -1. *)
zero["F2 boson transform",((1-r)/(w-I nu)+r (1-1/r)/(-w-I nu))/
  (2 w (1-r))-1/(w^2+nu^2)];
zero["F2 fermion transform",-(1+r)/((1+r) (xi-I lambda))+
  (xi+I lambda)/(xi^2+lambda^2)];
check["F2 half-integer index",model[24,{1,1,1,N[2^52-1/2]}]===$Failed];

(* F3. Integrate the kth term of the Planck expansion. Its primitive
   gives 6/k^4 between zero and infinity. Weight the outward hemisphere
   by the direction cosine to obtain the aperture flux. *)
primitive = -Exp[-k x] (x^3/k+3 x^2/k^2+6 x/k^3+6/k^4);
zero["F3 Planck term",D[primitive,x]-x^3 Exp[-k x]];
zero["F3 energy",-(primitive /. x->0) k^4 Zeta[4]/Pi^2-Pi^2/15];
zero["F3 aperture",Integrate[mu,{mu,0,1}]/2-1/4];

(* F4. Use a unit-speed hyperbola and a rescaled small separation.
   The latter check fails if the subtracted correlation rounds to zero. *)
path = {Sinh[a t],Cosh[a t]-1}/a;
zero["F4 proper time",D[path,t]^2 . {1,-1}-1];
near["F4 short separation",48 Pi^2 model[26,{1,10^-60}][[6]]-1];

(* H1. Check the spontaneous rate and thermal ratio independently. *)
probe = model[27,{2,1,1/2,1,0}];
near["H1 commutator",8 Pi (probe[[2]]-probe[[1]])-1];
near["H1 thermal ratio",Exp[Pi] probe[[1]]/probe[[2]]-1];
near["H1 coincident levels",model[27,{2,0,1/2,3,1/2}][[{1,2,4,5}]]-
  {1/(8 Pi^2),1/(8 Pi^2),1/2,1/2}];

(* H2. Differentiate at fixed proper distance, first with respect to
   boost time and then twice with respect to proper time. *)
orbit = r {Sinh[k t],Cosh[k t]};
zero["H2 lapse",D[orbit,t]^2 . {1,-1}-(k r)^2];
zero["H2 proper acceleration",(D[orbit,{t,2}]/(k r)^2)^2 . {1,-1}+1/r^2];

(* H3. The surface gravity comes from half the horizon slope of g_tt.
   The proper acceleration of a static observer is the radial lapse slope. *)
lapse = Sqrt[1-2 m/r];
zero["H3 surface gravity",(D[lapse^2,r]/2 /. r->2 m)-1/(4 m)];
zero["H3 acceleration",D[lapse,r]-m/(r^2 lapse)];
near["H3 near horizon",model[29,{1,2+2^-51,1}][[3]] Sqrt[2^52+1]-1];

(* H4. Invert the temperature derivative along the Schwarzschild family. *)
area = 4 Pi (2 m)^2;
temperature = 1/(8 Pi m);
zero["H4 first law",temperature D[area/4,m]-1];
zero["H4 heat capacity",1/D[temperature,m]+8 Pi m^2];

(* H5. Check the local mass-loss law and the photon blackbody coefficient
   using the aperture flux of F3. Resolve an early, non-zero mass loss. *)
mass = (m^3-3 alpha t)^(1/3);
zero["H5 mass loss",D[mass,t]+alpha/mass^2];
near["H5 blackbody",16 Pi model[25,{1/(8 Pi),0}][[8]]-1/(15360 Pi)];
near["H5 early emission",model[31,{2,1,1,10^-80}][[6]] 10^80-7/12];
near["H5 cut-off",model[31,{10^40,1,1,1}][[{3,4,5,8}]]-{1,1/(8 Pi),1,0}];

(* Parse digits only. Short chunks keep the largest binary64 denominator
   (324 decimal digits) within the default recursion limit in Mathics.
   Bound lengths, then check the denominator, exponent and significand. *)
decimal[text_] := If[StringLength[text]<=30,FromDigits[text],
  Fold[(#1 10^StringLength[#2]+FromDigits[#2])&,0,
    StringCases[text,RegularExpression["[0-9]{1,30}"]]]];
dyadic[text_] := Module[{parts,negative,n,d},
  If[StringLength[text]>635 ||
      !StringMatchQ[text,RegularExpression["-?[0-9]+/[1-9][0-9]*"]],
    fail["malformed ratio"]];
  negative = StringTake[text,1]=="-";
  parts = StringSplit[If[negative,StringDrop[text,1],text],"/"];
  {n,d} = decimal /@ parts;
  If[d>2^1074 || d=!=2^(IntegerLength[d,2]-1) || n>=2^1024 ||
      Mod[n,2^Max[0,IntegerLength[n,2]-53]]=!=0,fail["invalid binary64 ratio"]];
  If[negative,-n,n]/d
];
check["binary64 range",dyadic["1/"<>ToString[2^1074]]===2^-1074 &&
  dyadic[ToString[2^1024-2^971]<>"/1"]===2^1024-2^971];
format[x_] := If[Sign[x]==0,"0.0",StringReplace[ToString[x,InputForm],
  {RegularExpression["`+[0-9]*([.][0-9]*)?"]->"","*^"->"e"}]];
widths = {6,8,7,6,8,8,8,8,6,5,8,6,7,8,8,7,8};
filename = Environment["THERMO_FIELDS_INPUT"];
If[!StringQ[filename] || !FileExistsQ[filename],fail["missing THERMO_FIELDS_INPUT"]];
rows = ReadList[filename,String];
If[!ListQ[rows] || Length[rows]==0,fail["missing rows"]];
tested = 0;
Do[
  fields = StringSplit[line,","];
  If[StringRiffle[fields,","]=!=line || !(2<=Length[fields]<=9) ||
      !StringMatchQ[First[fields],RegularExpression["[0-9]{2}"]],fail["malformed row"]];
  id = FromDigits[First[fields]];
  If[!(15<=id<=31),fail["invalid selector"]];
  result = model[id,dyadic /@ Rest[fields]];
  If[result===$Failed,
    Print["FIELDS=invalid"],
    If[!ListQ[result] || Length[result]=!=widths[[id-14]] ||
        !VectorQ[result,(Head[#]===Real || Head[#]===Rational || IntegerQ[#]&)],
      fail[{"incomplete calculation",id,result}]];
    Print["FIELDS=",StringRiffle[format /@ result,","]]];
  tested++,
  {line,rows}];
If[assertions=!=57 || tested=!=Length[rows],fail[{"incomplete checks",assertions,tested}]];
Print["FIELDS-PASS ",assertions," ",tested];
Quit[0];
