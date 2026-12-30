Get[FileNameJoin[{DirectoryName[$InputFileName],"Molecular.wl"}]];
report=TestReport[{
 VerificationTest[MolecularElasticContact[1,2,{2,0},{0,0},{-1,0}],{{-2/3,0},{4/3,0},{-8/3,0}}],
 VerificationTest[MolecularElasticContact[2,3,{4,1},{1,1},{-4/5,3/5}],{{212/125,341/125},{317/125,-19/125},{-576/125,432/125}}],
 VerificationTest[Module[{u={4,1},v={1,1},r},r=MolecularElasticContact[2,3,u,v,{-4/5,3/5}];{2 r[[1]]+3 r[[2]],2 r[[1]].r[[1]]+3 r[[2]].r[[2]]}],{{11,5},40}],
 VerificationTest[MolecularPairImpact[{-7,3},{3,0},5,4],1],
 VerificationTest[MolecularPairImpact[{-3,1},{2,0},1,2],Null],
 VerificationTest[MolecularPlaneImpact[7/4,1,2],7/4],
 VerificationTest[MolecularPlaneImpact[7/4,-1,2],Null],
 VerificationTest[MolecularElasticContact[0,2,{2,0},{0,0},{-1,0}],$Failed]
}];Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
