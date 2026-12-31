# Independent direct-temperature ODE RK4, 256-bit, fixed small step.
using Test
setprecision(BigFloat,256)
const RG=BigFloat(Float64(8.31446261815324))
function reference(a)
 ts,p0,M,g,gamma,h1,L1,h2,L2,h0,t0,v0,heat,drag,duration=a
 cp=gamma/(gamma-1)*RG/M;adiabatic=g/cp
 Ta(h)=h<=h1 ? ts-L1*h : ts-L1*h1-L2*(h-h1)
 function rhs(y)
  z,v,T,Q,D,G=y;t=Ta(h0+z);q=cp*heat*(t-T)
  [v,g*(T/t-1)-drag*v,-adiabatic*(T/t)*v+heat*(t-T),q,drag*v*v,abs(q)]
 end
 y=BigFloat[0,v0,t0,0,0,0];n=ceil(Int,duration/big"0.0025");dt=duration/n
 for _ in 1:n
  k1=rhs(y);k2=rhs(y+dt/2*k1);k3=rhs(y+dt/2*k2);k4=rhs(y+dt*k3)
  y+=dt/6*(k1+2k2+2k3+k4)
 end
 h=h0+y[1];T=y[3];tt=ts;ell=BigFloat(0);z=BigFloat(0)
 for (thick,L) in [(h1,L1),(h2,L2)]
  span=min(thick,max(BigFloat(0),h-z));ell+=-g*M/RG*(iszero(L) ? span/tt : -log1p(-L*span/tt)/L)
  h<=z+thick&&break
  tt-=L*thick;z+=thick
 end
 p=p0*exp(ell);rho=p*M/(RG*T)
 residual=cp*(T-t0)+g*y[1]+(y[2]^2-v0^2)/2-y[4]+y[5]
 @test abs(residual)<=big"1e-6"+big"1e-8"*(abs(cp*(T-t0))+abs(g*y[1])+abs(y[4])+y[5])
 [y...,p,rho]
end
@testset "Independent dynamic dry parcel" begin
 for ln in eachline(joinpath(@__DIR__,"dynamic-dry-parcel-fixtures.txt"))
  a,b=map(x->parse.(Float64,split(x,',')),split(ln,';'))
  got=reference(BigFloat.(a))
  for (x,y) in zip(got,b)
   @test abs(Float64(x)-y)<=2e-6*max(1,abs(y))
  end
 end
end

@testset "Exact stored anchor domain (separate from interior ODE)" begin
 f(x)=rationalize(BigInt,Float64(x);tol=0)
 valid(L,h,z,v,w)=0<=f(h)+f(z)<=sum(f.(L)) && -500<=f(v)+f(w)<=500
 for v in [1e-10,1e-9,1e-8]
  z=v*1e-6
  @test !valid([10000.],10000.,z,v,0.)
  @test valid([10000.],10000.,-z,-v,0.)
  @test !valid([10000.],0.,-z,-v,0.)
  @test valid([10000.],0.,z,v,0.)
 end
 @test valid([10000.,1+2.0^-52],10001.,1e-16,0.,0.)
 @test !valid([10000.,1.5-2.0^-52],10001.5,0.,0.,0.)
 @test !valid([10000.],1.,0.,500.,1e-16)
 @test !valid([10000.],1.,0.,-500.,-1e-16)
 @test valid([10000.],1.,0.,500.,-1e-16)
 @test valid([10000.],1.,0.,-500.,1e-16)
end
