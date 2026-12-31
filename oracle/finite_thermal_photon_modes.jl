# Independent 384-bit finite eigenmode sums and geometric moments.
using Test
setprecision(BigFloat,384)
function reference(L,t,cap)
 a=zeros(BigFloat,9);nn=0;ng=0
 for i in 0:cap,j in 0:cap,k in 0:cap
  n=[i,j,k];p=count(!iszero,n);p<2&&continue;g=p-1;nn+=1;ng+=g
  y=n./L;w=sum(y.^2);x=sqrt(w)/t;f=1/expm1(x);N=g*f;Z=-g*log1p(-exp(-x));U=g*x*f;C=g*x*x*f*(1+f);V=g*f*(1+f)
  a .+= [N,Z,U,Z+U,C,V,(U .* y.^2 ./ w)...]
 end
 @test nn==cap^3+3cap^2;@test ng==2cap^3+3cap^2
 a
end
function tails(L,t,cap)
 c=1 ./ (sqrt(BigFloat(3)).*L.*t);m=cap+1;den=-expm1(-BigFloat(m)/(maximum(L)*t));z=u=cv=nv=BigFloat(0)
 for j in 1:3
  a=zeros(BigFloat,3);b=copy(a);d=copy(a)
  for i in 1:3
   q=exp(-c[i]);n=i==j ? m : 0
   a[i]=q^n/(1-q);b[i]=a[i]*(n+q/(1-q));d[i]=a[i]*(n^2+2n*q/(1-q)+q*(1+q)/(1-q)^2)
  end
  p=prod(a)
  f=sum(c[i]*b[i]*prod(a[k] for k in 1:3 if k!=i) for i in 1:3)
  g=sum(c[i]^2*d[i]*prod(a[k] for k in 1:3 if k!=i) for i in 1:3)+sum(2c[i]*c[k]*b[i]*b[k]*a[6-i-k] for i in 1:3 for k in i+1:3)
  z+=2p/den;u+=2sqrt(BigFloat(3))*f/den;cv+=6g/den^2;nv+=2p/den^2
 end
 log.([z,z,u,z+u,cv,nv,u])
end
@testset "Independent finite cavity" begin
 for ln in eachline(joinpath(@__DIR__,"finite-thermal-photon-fixtures.txt"))
  ls,ts,ks,vs,bs=split(ln,'|');L=BigFloat.(parse.(Float64,split(ls,',')));t=BigFloat(parse(Float64,ts));cap=parse(Int,ks);v=parse.(Float64,split(vs,','));b=parse.(Float64,split(bs,','))
  for (x,y) in zip(reference(L,t,cap),v)
   @test abs(Float64(x)-y)<=2e-12*max(abs(y),1e-300)
  end
  for (x,y) in zip(tails(L,t,cap),b)
   @test abs(Float64(x)-y)<=2e-12*max(abs(y),1e-300)
  end
 end
end
