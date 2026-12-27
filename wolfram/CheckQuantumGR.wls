(* Use wolframscript -file or mathics -q -f. THERMO_QGR_INPUT names a file of
   comma-separated numeric inputs. The first column is a private ID from 1 to 14.
   See docs/quantum-gr-models.md for domains and units. No reference outputs
   are available to this process. An external checker compares each row. *)
$IterationLimit = 1000000;
Get[FileNameJoin[{DirectoryName[$InputFileName], "QuantumGR.wl"}]];
assertions = 0;
fail[name_] := (Print["QGR failure  ", name]; Quit[1]);
check[name_, ok_] := If[TrueQ[ok], assertions++, fail[name]];
zero[name_, residual_] := check[name, Simplify[Together[residual]] === 0];

(* Q1 and Q2. Traceless Hermitian Pauli combination and its spectral
   projectors. The measurement identity uses the unit vector u,v,w. *)
d = {{w,u-I v},{u+I v,-w}};
zero["Q1 Cayley-Hamilton", Tr[d.d]/2 - (u^2+v^2+w^2)];
zero["Q1 traceless", Tr[d]];
rho = {{p,x+I y},{x-I y,1-p}};
zero["Q2 purity", Tr[rho.rho] - (1+4 x^2+4 y^2+(2 p-1)^2)/2];
zero["Q2 probability", Tr[((IdentityMatrix[2]+d)/2).rho] -
  (1+2 x u-2 y v+(2 p-1) w)/2];

(* Q3. For real amplitudes the reduced determinants coincide and give
   the squared area. Check a complex example separately for orientation. *)
amp = {{x,y},{u,v}};
zero["Q3 determinant", Det[amp.Transpose[amp]] - (x v-y u)^2];
zero["Q3 joint purity", Tr[MatrixPower[amp.Transpose[amp],2]] -
  Tr[MatrixPower[Transpose[amp].amp,2]]];
example = ThermoKit`QuantumGR`QGRResult[3,{1,0,0,1,1,0,0,0}];
check["Q3 phases", Max[Abs[Take[example,6] - {2/3,1/3,0,2/3,0,-1/3}]] < 10^-25];

(* Q4. Trace preservation and positivity for a qubit with survival s.
   Each term in the determinant residual is non-negative on the domain. *)
ops = {Sqrt[1-q] {{1,0},{0,Sqrt[s]}}, Sqrt[1-q] {{0,Sqrt[1-s]},{0,0}},
  Sqrt[q] {{Sqrt[s],0},{0,1}}, Sqrt[q] {{0,0},{Sqrt[1-s],0}}};
out = Total[(#.rho.Transpose[#]&) /@ ops];
zero["Q4 trace", Tr[out]-1];
zero["Q4 coherence", out[[1,2]]-Sqrt[s] (x+I y)];
zero["Q4 determinant", Det[out] - s Det[rho] - (1-s) (q (1-q)+s (1-p-q)^2)];

(* Q5. x,y are Boltzmann factors. Compare reversed paths in forward
   order. A separate three-level cyclic drive detects a mistaken replay. *)
paths = {1-f,f,x f,x (1-f)}/(1+x);
reversePaths = {1-f,y f,f,y (1-f)}/(1+y);
weights = {1,y,1/x,y/x};
zero["Q5 Jarzynski", paths.weights-(1+y)/(1+x)];
check["Q5 Crooks", Simplify[paths weights - (1+y)/(1+x) reversePaths] === {0,0,0,0}];
cycle = {{0,1,0},{0,0,1},{1,0,0}};
initial = {1,1/2,1/3};
final = {1,1/4,1/5};
paired = DiagonalMatrix[initial].cycle Outer[Times,1/initial,final];
check["Q5 reverse drive", paired === Transpose[DiagonalMatrix[final].Inverse[cycle]] &&
  paired =!= Transpose[DiagonalMatrix[final].cycle]];

(* Q6. Fixed point and cycle work with heat into the working substance. *)
before = (rc pc+(1-rc) rh ph)/(rh+rc-rc rh);
after = (1-rh) before+rh ph;
zero["Q6 periodicity", (1-rc) after+rc pc-before];
zero["Q6 work", (dh-dc) (after-before) -
  (dh-dc) rh rc (ph-pc)/(rh+rc-rc rh)];
zero["Q7 entropy slope", D[-p Log[p]-(1-p) Log[1-p],p] + Log[p]-Log[1-p]];
check["Q7 one bit", Abs[Last[ThermoKit`QuantumGR`QGRResult[7,{1/2,0,1}]]-Log[2]] < 10^-25];

(* R1. Use K1' = -K2+K1/z and K2' = -K1-2 K2/z. Pressure follows
   from the mean gamma minus the mean reciprocal gamma. *)
rules = {k1'[z] -> -k2[z]+k1[z]/z, k2'[z] -> -k1[z]-2 k2[z]/z};
ratio = k1[z]/k2[z];
zero["R1 heat capacity", (-z^2 D[3/z+ratio,z] /. rules) -
  (3+z^2 (1-ratio^2)-3 z ratio)];
zero["R1 pressure", (-(D[Log[k2[z]/z],z] /. rules)-ratio) z/3 - 1];
zero["R1 speed integral", D[-Exp[-z x] ((x^2+2 x)/z+(2 x+2)/z^2+2/z^3),x] -
  (x^2+2 x) Exp[-z x]];

(* R2 and R3. The independent transfers conserve redshifted energy
   and local particle count respectively. *)
zero["R2 entropy slope", (D[s1[u-x/a]+s2[v+x/b],x] /. x->0 /.
  {s1'[u]->1/t1,s2'[v]->1/t2}) - (1/(b t2)-1/(a t1))];
zero["R2 work ledger", a qa+b qb - t (qa/(t/a)+qb/(t/b))];
zero["R3 reduced cost", (e-mu/a)/(t/a)-(a e-mu)/t];

(* R4 and R5. A single ray and a homogeneous photon gas have
   different measures. The wavelength conversion uses |d nu/d l|. *)
intensity[t_, f_] := 2 h f^3/c^2/(Exp[h f/(k t)]-1);
zero["R4 radiance", intensity[g t,g nu]-g^3 intensity[t,nu]];
zero["R4 unit conversion", -D[c/l,l] intensity[t,c/l] -
  2 h c^2/l^5/(Exp[h c/(l k t)]-1)];
zero["R5 occupation", (nu/a)/(t/a)-nu/t];
zero["R5 adiabatic expansion", D[(t/a)^4 a^3,a] + (t/a)^4 D[a^3,a]/3];

(* R6 and R7. Heat capacity along the virial sequence. Check the exact
   stellar pressure profile by differentiation against the TOV equation. *)
zero["R6 equilibrium residual", 3 n theta-b/(b/(3 n theta))];
zero["R6 capacity", D[3 n theta/2-b/(b/(3 n theta)),theta]+3 n/2];
press = (r[x]-a)/(3 a-r[x]);
zero["R7 hydrostatic balance", (D[press,x] /. r'[x]->-c x/r[x]) +
  c x (1+press) (1+3 press)/(2 r[x]^2)];
zero["R7 zero surface pressure", (press /. r[x]->a)];

(* R7 stellar integration benchmark. For a zero-temperature ideal
   Fermi gas x=p_F/(m c). Strip the common density scale from energy
   (including rest energy) and pressure. Check the two primitives
   separately against their momentum integrands, then the enthalpy. *)
energy = (x Sqrt[1+x^2] (1+2 x^2)-ArcSinh[x])/8;
pressure = (x Sqrt[1+x^2] (2 x^2-3)+3 ArcSinh[x])/24;
zero["R7 Fermi energy", D[energy,x]-x^2 Sqrt[1+x^2]];
zero["R7 Fermi pressure", D[pressure,x]-x^4/(3 Sqrt[1+x^2])];
zero["R7 Fermi enthalpy", energy+pressure-x^3 Sqrt[1+x^2]/3];
check["R7 Fermi vacuum", ({energy,pressure} /. x->0) === {0,0}];

(* Endpoint probes. Scale tiny effects before comparing with their
   limiting forms, so that rounding the result to zero fails. *)
check["Q1 shifted origin", Abs[ThermoKit`QuantumGR`QGRResult[1,{1000,1000,0,0}][[5]] +
  1000-Log[2]] < 10^-24];
check["Q7 rare error", Abs[10^100 ThermoKit`QuantumGR`QGRResult[7,{0.5,1.*^-100,1.}][[2]] -
  (1+100 Log[10])] < 10^-12];
check["R3 saturated occupation", Abs[Exp[100] Last[ThermoKit`QuantumGR`QGRResult[10,
  {0,1,1,100,0}]] + 1] < 10^-24];
rayleighJeans = 2 (1380649/10^29) 300 (10^-50/299792458)^2;
check["R4 low frequency", Abs[ThermoKit`QuantumGR`QGRResult[11,{1,300,10^-50}][[3]] /
  rayleighJeans - 1] < 10^-24];
check["R7 weak field", Abs[10^50 ThermoKit`QuantumGR`QGRResult[14,{10^-50,1/2}][[3]] -
  3/16] < 10^-24];

(* Parse accepted decimal literals as exact rationals by digits only.
   Length and exponent limits bound allocation before taking powers. *)
signedInteger[text_] := Module[{s=StringTake[text,1], d},
  d = If[MemberQ[{"+","-"},s],StringDrop[text,1],text];
  If[s=="-",-1,1] FromDigits[d]
];
decimal[text_] := Module[{parts,mant,exponent,dot},
  If[StringLength[text]>128 ||
     !StringMatchQ[text,RegularExpression["[+-]?[0-9]+([.][0-9]+)?([eE][+-]?[0-9]+)?"]],
    fail["malformed number"]];
  parts = StringSplit[ToLowerCase[text],"e"];
  mant = First[parts];
  exponent = If[Length[parts]==2,signedInteger[Last[parts]],0];
  If[Abs[exponent]>400,fail["exponent out of range"]];
  dot = StringSplit[mant,"."];
  If[Length[dot]==2, exponent -= StringLength[Last[dot]]];
  signedInteger[StringJoin[dot]] 10^exponent
];
format[x_] := StringReplace[ToString[N[x,22],InputForm],
  {RegularExpression["`+[0-9]*([.][0-9]*)?"]->"","*^"->"e"}];
widths = {8,6,8,6,8,6,4,5,8,5,6,8,8,6};
filename = Environment["THERMO_QGR_INPUT"];
If[!StringQ[filename] || !FileExistsQ[filename],fail["missing THERMO_QGR_INPUT"]];
rows = ReadList[filename,String];
If[!ListQ[rows] || Length[rows]==0,fail["missing rows"]];
tested = 0;
Do[
  fields = StringSplit[line,","];
  If[StringRiffle[fields,","] =!= line || Length[fields]<2,fail["malformed row"]];
  id = decimal[First[fields]];
  If[!IntegerQ[id] || !(1<=id<=14),fail["invalid model id"]];
  result = ThermoKit`QuantumGR`QGRResult[id, decimal /@ Rest[fields]];
  If[result === $Failed,
    Print["QGR=invalid"],
    If[!ListQ[result] || Length[result] =!= widths[[id]] ||
       !VectorQ[result, (Head[#]===Real || IntegerQ[#] || Head[#]===Rational&)],
      fail[{"incomplete calculation", id, result}]];
    Print["QGR=", StringRiffle[format /@ result,","]]];
  tested++,
  {line,rows}];
If[assertions =!= 40 || tested =!= Length[rows], fail[{"incomplete checks",assertions,tested}]];
Print["QGR-PASS ", assertions, " ", tested];
Quit[0];
