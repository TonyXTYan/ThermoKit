using Test
setprecision(BigFloat,384)
const RG=BigFloat(Float64(8.31446261815324))
function root(f,lo,hi)
 @test f(lo)<=0<=f(hi)
 for _ in 1:400
  m=(lo+hi)/2
  if f(m)<0;lo=m;else;hi=m;end
 end
 (lo+hi)/2
end
@testset "Independent coupled implicit roots" begin
 for line in eachline(joinpath(@__DIR__,"selective-membrane-fixtures.txt"))
  v,e=map(x->parse.(Float64,split(x,',')),split(line,';'))
  L,R,a,b,T,k,m,g,pL,pR,q,s,dt=BigFloat.(v)
  rt=RG*T;h=1000g/(10^6*BigFloat(Float64(.01)))
  function F(q,s)
   l=L-q;r=R+q;A=a-s;B=b+s
   -(pL-pR)*q+h*(l*l+r*r)/2+rt*(A*log(A/l)-A+B*log(B/r)-B)
  end
  D(x)=pL-pR+h*(L-R-2x)-rt*((a-s)/(L-x)-(b+s)/(R+x))
  eps=big"1e-12"
  q1=k==0 ? q : root(x->x-q-dt*k*D(x),-R+b+s+eps,L-a+s-eps)
  B(x)=log((a-x)/(L-q1))-log((b+x)/(R+q1))
  s1=m==0 ? s : root(x->x-s-dt*m*B(x),max(-b+eps,a-(L-q1)),min(a-eps,R+q1-b))
  got=[q1,s1,F(q1,s)-F(q,s),F(q1,s1)-F(q1,s),F(q1,s1)-F(q,s)]
  for (x,y) in zip(got,e)
   @test abs(Float64(x)-y)<=max(1e-14,abs(y)*1e-13)
  end
  @test got[3]<=0 && got[4]<=0
  @test L-q1>0 && R+q1>0 && a-s1>0 && b+s1>0
  @test abs((L-q1)+(R+q1)-(L+R))<=big"1e-100"
  @test abs((a-s1)+(b+s1)-(a+b))<=big"1e-100"
 end
end
