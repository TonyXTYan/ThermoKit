# Independent 384-bit direct finite mode moments and supplied inverse CDF.
using Test
setprecision(BigFloat,384)
parsevec(s)=isempty(s) ? Float64[] : parse.(Float64,split(s,','))
function reference(L,t,cap,rows)
 mean=zeros(BigFloat,5);cov=zeros(BigFloat,5,5);samples=zeros(BigFloat,length(rows),5);offset=0
 for i in 0:cap,j in 0:cap,k in 0:cap
  n=[i,j,k];g=count(!iszero,n)-1;g<1&&continue
  y=n./L;r=sum(y.^2);x=sqrt(r)/t;f=1/expm1(x);a=[1,x,(x .* y .^ 2 ./ r)...]
  mean .+= g*f.*a;cov .+= g*f*(1+f).*(a*a')
  for h in eachindex(rows)
   m=sum(floor(Int,-log1p(-BigFloat(rows[h][offset+p]))/x) for p in 1:g)
   samples[h,:] .+= m.*a
  end
  offset+=g
 end
 mean,cov,samples
end
@testset "finite photon joint covariance" begin
 for ln in eachline(joinpath(@__DIR__,"finite-photon-joint-fixtures.txt"))
  l,t,k,m,c,lc,u,s=split(ln,'|');L=BigFloat.(parsevec(l));T=BigFloat(parse(Float64,t));K=parse(Int,k);state=parse(UInt32,u);g=2K^3+3K^2;rows=[Float64[] for _ in 1:3];for row in rows,_ in 1:g;state=UInt32(1664525)*state+UInt32(1013904223);push!(row,(Float64(state)+.5)/2.0^32);end;a,b,d=reference(L,T,K,rows)
  for (x,y) in zip(vcat(a,vec(b'),vec(d')),vcat(parsevec(m),parsevec(c),parsevec(s)))
   @test abs(Float64(x)-y)<=2e-11*max(abs(y),1e-300)
  end
  for (x,y) in zip(vec(b'),parsevec(lc))
   @test x==0 ? y== -Inf : abs(Float64(log(x))-y)<=2e-11*max(abs(y),1e-300)
  end
 end
end
