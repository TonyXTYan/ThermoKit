# Independent 384-bit analytic piston reference (different integral form).
using Test
setprecision(BigFloat,384)
const RG=BigFloat(Float64(6.02214076e23*1.380649e-23))
vals(s)=parse.(Float64,split(s,','))
function ref(c,f)
 n,t0,v0,dim,v1,dt,K,ta=c;cv=dim/2;C=cv*n*RG;L=log(v1/v0)*f;a=L/cv;b=K*dt*f/C;z=a+b
 if z==0;T=t0+b*ta;avg=t0+b*ta/2
 else;T=t0*exp(-z)+b*ta*(-expm1(-z))/z;avg=t0*(-expm1(-z))/z+b*ta*(z+expm1(-z))/z^2;end
 dT=T-t0;V=v0*exp(L);W=n*RG*L*avg;Q=K*dt*f*(ta-avg);dU=C*dT
 sg=C*log(T/t0)+n*RG*L;sb=-Q/ta;st=sg+sb
 if K==0;Q=sg=sb=st=BigFloat(0);end
 if v1==v0;W=BigFloat(0);Q=dU;sb=-Q/ta;st=sg+sb;end
 if t0==ta&&v0==v1;dT=dU=Q=sg=sb=st=BigFloat(0);end
 # Scale heat rate from independent exact analytic gap; 384 bits can lose
 # a transient far smaller than the relative precision of the endpoint.
 h=K*((ta-t0)*exp(-z)+(z==0 ? a*ta : a*ta*(-expm1(-z))/z))
 w=n*RG*log(v1/v0)/dt*T
 [T,V,n*RG*T/V,C*T,dT,avg,Q,W,dU,sg,sb,st,h,w,log(v1/v0)/dt*V]
end
@testset "115 finite-rate piston reference fixtures, 384 bits" begin
 lines=readlines(joinpath(@__DIR__,"finite-rate-piston-fixtures.txt"));@test length(lines)==115
 for line in lines
    f=split(line,'|');c=BigFloat.(vals(f[3]));frac=BigFloat(parse(Float64,f[4]));expected=vals(f[5]);a=ref(c,frac)
    @testset "$(f[2])" begin
      for (i,(x,y)) in enumerate(zip(a,expected))
       @test abs(Float64(x)-y)<=max(abs(y)*(i in (10,11,12) ? 1e-7 : 3e-9),y==0 ? 1e-12 : 1e-300)
      end
    end
 end
 # Positive but tiny combined entropy and representable late flux references.
 c=BigFloat.([1,300,1,3,exp(1.5e-9),1,1.5*Float64(RG)*1e-9,300]);@test abs(ref(c,BigFloat(1))[12]/BigFloat(4.157230756876879e-27)-1)<big"1e-8"
 c=BigFloat.([1,300,1,3,1,0.000009353770445422395,1e9,600]);h=ref(c,BigFloat(1))[13];@test big"5.69e-315"<h<big"5.71e-315"
end
