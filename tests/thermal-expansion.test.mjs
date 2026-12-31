import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {thermalLogStrain,typicalMaterialLaw,isotropicSolidExpansion,volumetricLiquidExpansion,airFreeWaterDensity,airFreeWaterExpansion,ballAndRingFit,expansionGap,constrainedThermalStress,bimetalFreeBeam,anharmonicBondReference} from '../js/thermal-expansion.js';
const law=v=>({from:v[0],to:v[1],reference:v[2],alpha0:v[3],slope:v[4]});
const near=(a,b,n='',tol=4e-9)=>{if(b===null){assert.equal(a,null,n);return}assert.ok(a!==null&&Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*tol,b===0?1e-12:8*Number.MIN_VALUE),n+' '+a+' vs '+b)};
const same=(a,b,n)=>{assert.equal(a.length,b.length,n);a.forEach((x,i)=>near(x,b[i],n+' '+i))};
test('90 independent 100-digit expansion, water, elastic and bond fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/thermal-expansion-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,90);
 for(const line of lines){const[k,n,a,b]=line.split('|'),v=a.split(',').map(Number),out=b.split(',').map(x=>x==='-'?null:Number(x));
  if(k==='I'){const r=isotropicSolidExpansion({...law(v),length0:v[5],area0:v[6],volume0:v[7],density0:v[8]});same([r.logStrain,r.alphaAtFrom,r.alphaAtTo,r.meanAlpha,r.lengthFraction,r.areaFraction,r.volumeFraction,r.length,r.area,r.volume,r.lengthChange,r.areaChange,r.volumeChange,r.density,r.mass],out,n);near(r.density*r.volume,r.mass,'mass')}
  else if(k==='L'){const r=volumetricLiquidExpansion({from:v[0],to:v[1],reference:v[2],beta0:v[3],betaSlope:v[4],volume0:v[5],density0:v[6]});same([r.logVolumeRatio,r.betaAtFrom,r.betaAtTo,r.meanBeta,r.volumeFraction,r.volume,r.volumeChange,r.density,r.mass],out,n)}
  else if(k==='W'){const r=airFreeWaterExpansion({fromC:v[0],toC:v[1],volume0:v[2]});same([r.from.density,r.from.beta,r.to.density,r.to.beta,r.volumeFraction,r.volumeRatio,r.volumeChange,r.volume,r.mass],out,n)}
  else if(k==='F'){const r=ballAndRingFit({ball:{...law(v),diameter:v[5]},ring:{...law(v.slice(6)),diameter:v[11]}});same([r.ballDiameter,r.ringDiameter,r.ballChange,r.ringChange,r.initialClearance,r.clearance],out,n)}
  else if(k==='C'){const r=constrainedThermalStress({...law(v),young:v[5],imposedStrain:v[6]});same([r.thermalStrain,r.imposedStrain,r.mechanicalStrain,r.stress,r.energyDensity],out,n)}
  else if(k==='B'){const r=bimetalFreeBeam({bottom:{...law(v),thickness:v[5],young:v[6]},top:{...law(v.slice(7)),thickness:v[12],young:v[13]},length:v[14]});same([r.bottomThermalStrain,r.topThermalStrain,r.mismatch,r.neutralAxis,r.neutralStrain,r.interfaceStrain,r.curvature,r.flexuralRigidityPerWidth,...r.stresses,r.tipAngle,r.tipX,r.tipY,r.bendRadius],out,n);const scale=Math.max(...r.stresses.map(Math.abs),1);assert.ok(Math.abs(r.forceResidual)<1e-10*scale*(v[5]+v[12]));assert.ok(Math.abs(r.momentResidual)<1e-10*scale*(v[5]+v[12])**2);}
  else{const r=anharmonicBondReference({quadratic:v[0],cubic:v[1],quartic:v[2],temperature:v[3],span:v[4],pairs:v[5]});same([r.mean,r.variance,r.secondMoment,r.logCoordinateIntegral,r.edgeRelative,r.dx],out,n)}
 }
});
test('isotropic scaling, reverse law, source-limited typical values and liquid anomaly',()=>{
 const a={from:280,to:320,reference:293.15,alpha0:1e-5,slope:1e-8},r=isotropicSolidExpansion(a),rev=isotropicSolidExpansion({...a,from:a.to,to:a.from,length0:r.length,area0:r.area,volume0:r.volume,density0:r.density});near(r.areaRatio,r.lengthRatio**2);near(r.volumeRatio,r.lengthRatio**3);near(rev.length,1);near(rev.volume,1);near(rev.density,1);
 const m=typicalMaterialLaw({material:'aluminum',from:293.15,to:303.15});near(m.alpha0,23.1e-6);near(thermalLogStrain(m).logStrain,231e-6);assert.throws(()=>typicalMaterialLaw({material:'aluminum',from:200,to:300}));
 const w=airFreeWaterDensity(3.983035);assert.equal(w.beta,0);near(w.density,999.97495);assert.ok(airFreeWaterDensity(0).beta<0&&airFreeWaterDensity(10).beta>0);assert.ok(airFreeWaterExpansion({fromC:0,toC:4}).volumeChange<0);assert.ok(airFreeWaterExpansion({fromC:4,toC:10}).volumeChange>0);
 const liquid=volumetricLiquidExpansion({from:293,to:303,beta0:1e-4});near(liquid.volumeFraction,Math.expm1(.001));
});
test('clearance, stress and bimetal physical limits',()=>{
 const l={from:293,to:303,alpha0:1e-5},h={...l,alpha0:2e-5};assert.equal(ballAndRingFit({ball:{...l,diameter:1},ring:{...l,diameter:1}}).fit,'touching-stored');assert.equal(ballAndRingFit({ball:{...h,diameter:1},ring:{...l,diameter:1}}).fit,'interference');assert.equal(expansionGap({initialGap:.001,left:{...l,length:1},right:{...l,length:1}}).fit,'clear');
 const s=constrainedThermalStress({...l,young:100e9});assert.ok(s.stress<0);near(s.stress,-100e9*Math.expm1(.0001));assert.ok(s.energyDensity>0);const z=constrainedThermalStress({...l,from:293,to:293,young:100e9});assert.equal(z.stress,0);
 const beam=(x,y)=>bimetalFreeBeam({length:.1,bottom:{...x,thickness:.001,young:100e9},top:{...y,thickness:.001,young:100e9}});const r=beam(l,h),m=beam(h,l);near(r.curvature,-m.curvature);near(r.curvature,3*(Math.expm1(.0002)-Math.expm1(.0001))/(2*.002));assert.equal(beam(l,l).curvature,0);assert.equal(beam(l,l).bendRadius,null);assert.ok(r.tipY>0&&m.tipY<0);
});
test('discrete anharmonic mirrored well and resolution warning, rejected domains',()=>{
 const a=anharmonicBondReference({cubic:0});assert.equal(a.mean,0);const b=anharmonicBondReference({cubic:-20}),c=anharmonicBondReference({cubic:20});near(b.mean,-c.mean);near(b.variance,c.variance);assert.ok(b.mean>0);assert.equal(b.status,'finite-grid');assert.equal(anharmonicBondReference({span:1}).status,'boundary-significant');assert.equal(anharmonicBondReference({quadratic:1e6,cubic:0,quartic:1,temperature:1,span:10,pairs:64}).status,'grid-under-resolved');
 for(const x of [{from:0,to:300,alpha0:1e-5},{from:293,to:300,alpha0:NaN},{from:1,to:2000,alpha0:.01}])assert.throws(()=>isotropicSolidExpansion(x));assert.throws(()=>airFreeWaterDensity(-1));assert.throws(()=>airFreeWaterDensity(41));assert.throws(()=>anharmonicBondReference({cubic:1e6}));assert.throws(()=>bimetalFreeBeam({bottom:{from:293,to:303,alpha0:1e-5,thickness:0,young:1e9},top:{from:293,to:303,alpha0:2e-5,thickness:.001,young:1e9}}));
});
