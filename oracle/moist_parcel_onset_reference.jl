# Independent 384-bit liquid pressure correlation and ideal mixture.
include(joinpath(@__DIR__,"victor_meyer_water.jl"))
const MRD,MRV,MCPD,MCPV=BigFloat.([287.05,461.51805,1005.,1850.])
satpressure(t)=PC*exp(TC/t*sum(a*(1-t/TC)^b for(a,b)in zip(A,AP)))
function bisectmoist(fn,lo,hi,increasing=true)
 for _=1:210
   m=(lo+hi)/2;if (fn(m)>0)==increasing;hi=m;else;lo=m;end
 end
 (lo+hi)/2
end
function moist_reference(t,p,rh,target)
 @assert TT<=t<=330 && 50000<=p<=110000 && 0<=rh<=1 && 10000<=target<=p
 e=rh*satpressure(t);x=e/p;dry=(p-e)/(MRD*t);wet=e/(MRV*t)
 w=wet/dry;q=wet/(dry+wet);r=(p/t)/(dry+wet);cp=(dry*MCPD+wet*MCPV)/(dry+wet);cv=cp-r;k=r/cp
 pmin=p*(TT/t)^(1/k);dew=nothing;lcl=nothing
 if rh==1;dew=t;lcl=t
 elseif rh>0
   if e>=satpressure(TT);dew=bisectmoist(u->satpressure(u)-e,TT,t);end
   if x*pmin>=satpressure(TT);lcl=bisectmoist(u->x*p*(u/t)^(1/k)-satpressure(u),TT,t,false);end
 end
 lp=lcl===nothing ? nothing : p*(lcl/t)^(1/k)
 if target==p;T=t;P=p;status=rh==1 ? "condensation-onset" : "initial-state"
 elseif lp!==nothing&&target<=lp;T=lcl;P=lp;status="condensation-onset"
 elseif target<=pmin;T=TT;P=pmin;status="liquid-domain-boundary"
 else;T=t*(target/p)^k;P=target;status="unsaturated-adiabat"
 end
 E=x*P;RH=status=="condensation-onset" ? big"1" : E/satpressure(T);dt=T-t
 status,[w,q,x,r,cp,cv,k,pmin,dew,lcl,lp,T,P,RH,E,P/(r*T),q*(MRV-MRD)/r,T*q*(MRV-MRD)/MRD,dt,cv*dt]
end
@testset "Independent moist mixture and liquid onset" begin
 for line in eachline(joinpath(@__DIR__,"moist-parcel-onset-fixtures.txt"))
   raw,status,vs=split(line,'|');a=parsevec(raw);expected=[x=="-" ? nothing : parse(Float64,x) for x in split(vs,',')]
   st,out=moist_reference(a...);@test st==status
   for (v,e) in zip(out,expected)
     if e===nothing;@test v===nothing
     else;@test v!==nothing && abs(Float64(v)-e)<=1e-10*abs(e);end
   end
 end
end
