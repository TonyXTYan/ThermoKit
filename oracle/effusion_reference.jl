# Independent high-precision fixture certificates (not a third scheduler).
using Test
setprecision(BigFloat,256)
vals(s)=parse.(BigFloat,split(s,','))
near(a,b)=abs(a-b)<=big"2e-12"*max(big"1",abs(b))
@testset "Aperture geometry, escape and impulse certificates" begin
 for line in eachline(joinpath(@__DIR__,"effusion-fixtures.txt"))
  name,ap,input,status,kind,wall,time,finish,imp,escape=split(line,'|')
  m,r,x,y,vx,vy,dt=vals(input);lo,hi=vals(ap);t=parse(BigFloat,time)
  xx=BigFloat[x,y];v=BigFloat[vx,vy];out=vals(finish);J=vals(imp)
  @test 0<=t<=dt
  @test all(near.(m.*(out[3:4]-v),J))
  @test near(sum(abs2,out[3:4]),sum(abs2,v))
  hit=xx+t.*v
  if kind=="escape"
   @test near(hit[1],10)
   @test lo+r<hit[2]<hi-r
   @test escape=="1"
   @test all(near.(out[1:2],hit))
  elseif kind=="rim"
   tip=wall=="0" ? lo : hi;n=(hit-BigFloat[10,tip])/r
   @test near(sum(abs2,n),1)
   @test all(near.(J,-2*m*sum(v.*n).*n))
  elseif kind=="wall"
   @test near(hit[1],10-r)
   @test all(near.(J,BigFloat[-2*m*vx,0]))
  else
   @test all(iszero,J)
   @test all(near.(out[1:2],hit))
  end
 end
end
# Independent numerical midpoint quadrature of dimensionless crossing-speed
# density and flux on [0,12]; tail beyond 12 negligible at this tolerance.
@testset "Flux-weighted speed and energy" begin
 n=100000;dx=big"12"/n;J=big"0";mass=big"0";mean=big"0"
 for i in 1:n
  z=(i-big"0.5")*dx;f=exp(-z*z/2)/sqrt(2*big(pi));chi=2*z*z*f
  J+=z*f*dx;mass+=chi*dx;mean+=z*z*chi*dx/2
 end
 @test abs(J-1/sqrt(2*big(pi)))<big"1e-9"
 @test abs(mass-1)<big"1e-9"
 @test abs(mean-big"1.5")<big"1e-9"
end
