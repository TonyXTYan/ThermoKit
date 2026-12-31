# Independent 1152-bit direct finite binomial and KL reference.
using Test
setprecision(BigFloat,1152)
parsevec(s)=parse.(Float64,split(s,','))
function reference(L,R,T,t,n,p0,bias,rate)
 q=L/(L+R*exp(-bias));qr=1-q;r0=1-p0;d=p0-q;z=rate*t;decay=exp(-z);a=-expm1(-z);dt=d*decay;p=p0*decay+q*a;r=r0*decay+qr*a
 D(p,r)=(p==0 ? 0 : p*log(p/q))+(r==0 ? 0 : r*log(r/qr))
 g0=n*T*D(p0,r0);g1=n*T*D(p,r)
 mu=n==0||p==0||r==0 ? BigFloat(NaN) : T*(log(p/q)-log(r/qr))
 if bias==0&&p0*(L+R)==L
  d=dt=g0=g1=BigFloat(0)
  mu=n==0 ? BigFloat(NaN) : BigFloat(0)
 end
 pmf(p,r)=[BigFloat(binomial(big(n),j))*p^j*r^(n-j) for j in 0:n]
 [q,qr,p,r,d,dt,-n*d*a,-n*rate*dt,mu,g0,g1,g0-g1,log(L+R*exp(-bias)),n*p*r],pmf(p,r),pmf(q,qr)
end
@testset "finite reservoir exchange" begin
 for row in eachline(joinpath(@__DIR__,"finite-ideal-reservoir-fixtures.txt"))
  c,N,V,P,Q=split(row,'|');L,R,T,t,p0,bias,rate=BigFloat.(parsevec(c));n=parse(Int,N)
  a,p,q=reference(L,R,T,t,n,p0,bias,rate)
  for (i,(x,y)) in enumerate(zip(a,parsevec(V)))
   @test isnan(y) ? isnan(x) : abs(Float64(x)-y)<=2e-10*max(abs(y),i==13 ? 1 : 1e-300)
  end
  for (u,v) in [(p,parsevec(P)),(q,parsevec(Q))]
   for (x,y) in zip(u,v);@test abs(Float64(x)-y)<=2e-10*max(abs(y),1e-300);end
  end
 end
end
