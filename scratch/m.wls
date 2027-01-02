Get["wolfram/Models.wl"];
Print["A ", ThermoKit`LabResult[33,{300,12,24,1200,3,0,0}]];
Print["B ", N[ThermoKit`LabResult[33,{300,12,24,1200,3,0,0}]]];
n=0; Do[r=N[ThermoKit`LabResult[33,{600,12,6,300,2,900,0.8}]]; Print["C ",r]; n++, {i,2}]; Print["n ",n];
rows = Import["oracle/models.csv", "CSV"]; Print[Length[rows]," ",InputForm[rows[[143]]]];
