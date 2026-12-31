# Independent 384-bit COM and ballistic split formulas.
using Test
setprecision(384)
stored(s)=BigFloat.(parse.(Float64,split(s)))
function encounter(a)
 m,M,v,q,side,kT,alpha,u,w=a
 mu=m*M/(m+M);rel=v-q;r=u<alpha ? side*sqrt(-2*kT*log(w)/mu) : -rel
 com=(m*v+M*q)/(m+M);nv=com+M*r/(m+M);nq=com-m*r/(m+M);J=m*(nv-v)
 [nv,nq,r,mu,J,-J,mu*(r*r-rel*rel)/2]
end
function kick(a)
 v,m,z=a;nv=v*exp(-z);[nv,m*(nv-v),m*(v*v-nv*nv)/2]
end
function splitrun(a)
 dt,drag,panels,side,p,v,q,w,m,M,r=a;h=dt/panels;loss=zero(dt);imp=zero(dt);events=0
 for _=1:Int(panels)
  old=w;w*=exp(-drag*h/2);imp+=M*(w-old);loss+=M*(old^2-w^2)/2
  gap=side*(p-q)-r;approach=-side*(v-w)
  t=approach>0 ? gap/approach : Inf
  if 0<=t<=h
   p+=v*t;q+=w*t;rel=v-w;v-=2*M*rel/(m+M);w+=2*m*rel/(m+M)
   p+=v*(h-t);q+=w*(h-t);events+=1
  else
   p+=v*h;q+=w*h
  end
  old=w;w*=exp(-drag*h/2);imp+=M*(w-old);loss+=M*(old^2-w^2)/2
 end
 [p,v,q,w,loss,imp,events]
end
close(a,b)=abs(a-b)<=big"3e-13"*max(abs(a),abs(b),big"1e-100")
@testset "Independent finite mass partition and drag" begin
 for (suffix,n,fn) in [("encounters",9,encounter),("kicks",3,kick),("splits",11,splitrun)]
  for line in eachline(joinpath(@__DIR__,"molecular-partition-thermal-drag-"*suffix*".txt"))
   a=stored(line);p=fn(a[1:n])
   for (x,y) in zip(p,a[n+1:end]); @test close(x,y);end
  end
 end
end
