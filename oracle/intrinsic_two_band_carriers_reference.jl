# Independent 256-bit direct Gauss-Legendre continuum and Newton neutrality.
include(joinpath(@__DIR__,"massive_continuum_reference.jl"))
const BKB,BEV,BME,BH=BigFloat.([1.380649e-23,1.602176634e-19,9.1093837139e-31,6.62607015e-34])
function intrinsic_reference(T,gap,me,mh,ge::Int,gh::Int,x)
 @assert 1<=ge<=64&&1<=gh<=64
 t,gap,me,mh,x=BigFloat.([T,gap,me,mh,x]);kt=BKB*t;ktev=kt/BEV;g=gap/ktev
 wave=BH/sqrt(2big(pi)*BME*kt);nc=ge*me^big"1.5"/wave^3;nv=gh*mh^big"1.5"/wave^3
 sym=big(ge)^2*rationalize(BigInt,me;tol=0)^3==big(gh)^2*rationalize(BigInt,mh;tol=0)^3
 mb=(log(nv)-log(nc))/2;z=sym ? big"0" : mb
 a=direct("fermi",3,z-g/2);b=direct("fermi",3,-z-g/2)
 for _ in 1:30
   r=log(nc*a[1])-log(nv*b[1])
   if sym||abs(r)<big"1e-30";break;end
   z-=r/(a[3]/a[1]+b[3]/b[1]);a=direct("fermi",3,z-g/2);b=direct("fermi",3,-z-g/2)
 end
 @assert abs(log(nc*a[1])-log(nv*b[1]))<big"1e-20"
 ec=z-g/2;eh=-z-g/2;n=nc*a[1];p=nv*b[1];pc=nc*kt*a[2];ph=nv*kt*b[2];slope=a[3]/a[1]+b[3]/b[1]
 fc=1/(exp(x-ec)+1);fh=1/(exp(x-eh)+1);dos=2sqrt(x)/sqrt(big(pi))
 [Int(sym),g,ktev,wave,nc,nv,ec,eh,z,n,p,(n+p)/2,pc,ph,slope,mb,sqrt(nc*nv)*exp(-g/2),fc,fh,nc*dos/ktev,nv*dos/ktev,nc*dos*fc/ktev,nv*dos*fh/ktev]
end
@testset "Independent two-band roots and density/occupation" begin
 for line in eachline(joinpath(@__DIR__,"intrinsic-two-band-carriers-fixtures.txt"))
   a=parse.(Float64,split(line,','));out=intrinsic_reference(a[1:4]...,Int(a[5]),Int(a[6]),a[7]);ref=a[8:end]
   for (i,(x,y)) in enumerate(zip(out,ref));@test abs(Float64(x)-y)<=max(1e-10*abs(y),i in (7,8,9,16) ? 1e-14 : 0.);end
 end
end
