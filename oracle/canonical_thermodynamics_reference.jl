# Independent high-precision implementation, exact stored Float64 operands.
# Not a production third port; deliberately uses simple weighted moments and
# high precision rather than the production tail scaling/expansion algorithm.
using Test
setprecision(BigFloat, 384)
vals(s)=BigFloat.(parse.(Float64,split(s,',')))
function verify(a,b)
 @test isfinite(a)
 f=Float64(a);expected=Float64(b)
 @test abs(f-expected)<=max(8*nextfloat(0.),abs(expected)*3e-10)
end
function canonical(es,gs,t)
 e0=minimum(es);d=es.-e0;x=d./t;w=gs.*exp.(-x);j=argmax(w);p0=w[j]
 l=log(p0)+log1p(sum(w[i]/p0 for i in eachindex(w) if i!=j;init=BigFloat(0)))
 lp=log.(gs).-x.-l;p=exp.(lp);mean=sum(p.*d);mx=sum(p.*x)
 # At high temperature a tiny log correction can be below the precision
 # of a dominant state's log weight; use the separately evaluated tail.
 top=log(p0);correction=log1p(sum(w[i]/p0 for i in eachindex(w) if i!=j;init=BigFloat(0)));lp=(log.(gs).-x.-top).-correction
 p=exp.(lp);mean=sum(p.*d);mx=sum(p.*x)
 U=sum(p.*es)
 [l-e0/t,l,e0-t*l,-t*l,U,mean,sum(p.*(d.-mean).^2),l+mx,-sum(p.*lp),sum(p.*(x.-mx).^2)],p,lp
end
function oscillator(s,t)
 x=s/t;q=exp(-x);ld=x<log(big"2") ? log(-expm1(-x)) : log1p(-q)
 n=exp(-x-ld);L=-ld;u=s*n;F=-t*L;entropy=L+x*n;cv=x*x*q/(-expm1(-x))^2
 [L-x/2,L,n,-x-ld,u,s/2,u+s/2,F,F+s/2,entropy,cv]
end
function spin(B,mu,t)
 h=B*mu;x=h/t;a=abs(x);q=exp(-2a);ld=log1p(q);up=(x>=0 ? 1 : q)/(1+q);down=(x>=0 ? q : 1)/(1+q)
 [a+ld,up,down,x>=0 ? -ld : -2a-ld,x>=0 ? -2a-ld : -ld,mu*tanh(x),-h*tanh(x),ld+2a*q/(1+q),4a*a*q/(1+q)^2,4mu*mu*q/(t*(1+q)^2),-abs(h)-t*ld]
end
cap(x)=x==0 ? BigFloat(1) : x*x*exp(-x)/(-expm1(-x))^2
function midpoint_simpson(f,L,n)
 h=L/n
 h/3*(f(0)+f(L)+sum((isodd(i) ? 4 : 2)*f(h*i) for i in 1:n-1))
end
function debye(theta,t)
 x=theta/t
 x<=1 ? 9*midpoint_simpson(u->u*u*cap(x*u),BigFloat(1),8192) : 9/x^3*midpoint_simpson(z->z*z*cap(z),min(x,BigFloat(64)),8192)
end
@testset "Independent canonical thermodynamic reference" begin
 for line in eachline(joinpath(@__DIR__,"canonical-thermodynamics-fixtures.txt"))
  f=split(line,'|');kind,name=f[1:2];v=vals(f[3])
  if kind=="C"
   # Parse integer degeneracies exactly, not via an intermediate inexact float.
   g=BigFloat.(parse.(Int64,split(f[5],',')));a,p,lp=canonical(vals(f[4]),g,v[1])
   for (actual,expected) in zip([a;p;lp],[vals(f[6]);vals(f[7]);vals(f[8])]);verify(actual,expected);end
  elseif kind=="E"
   foreach(verify,oscillator(v...),vals(f[4]))
  elseif kind=="P"
   foreach(verify,spin(v...),vals(f[4]))
  elseif kind=="D"
   verify(debye(v...),only(vals(f[4])))
  elseif kind=="K"
   d=sum(q*log(2q) for q in v[2:3]);foreach(verify,[d,v[1]*d],vals(f[4]))
  elseif kind=="M"
   g=parse.(Int64,split(f[4],','));delta=log1p(BigFloat(g[2]-g[1])/g[1])-(v[3]-v[2])/v[1];d=log1p(2*sinh(delta/4)^2);foreach(verify,[d,v[1]*d],vals(f[5]))
  elseif kind=="A"
   if occursin("canonical",name)
    l=log(big"2")-v[1]/v[2];actual=[l,-v[2]*l,log(big"2"),-v[2]*log(big"2")]
   else
    a=oscillator(v...);actual=a[[1,9,2,8]]
   end
   foreach(verify,actual,vals(f[4]))
  elseif kind=="T"
   a,p,_=canonical(BigFloat[0,1],BigFloat[1,1023],v[1]);foreach(verify,[a[[6,7,8,10]];p[2]],vals(f[4]))
  elseif kind=="N"
   if occursin("Debye",name)
    actual=[v[3]*debye(v[1],v[2])]
   elseif occursin("Einstein",name)
    a=oscillator(v[1],v[2]);actual=v[3].*a[[5,8,10,11]]
   else
    a=spin(v[1],BigFloat(1),v[2]);actual=v[3].*a[[8,9,10]]
   end
   foreach(verify,actual,vals(f[4]))
  end
 end
end
