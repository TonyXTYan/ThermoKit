# Independent 384-bit fixed geometry, directional linear solve and RK4 check.
using Test,LinearAlgebra
setprecision(BigFloat,384)
parsevec(s)=parse.(Float64,split(s,','))
function geom(phase,lead,spin)
 rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct=BigFloat.([.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005])
 ca=big(pi)*rc^2*1000;pa=big(pi)*rp^2*1000;ann=big(pi)*(rc-rd)*(rc+rd)*th*1000;base=ca*(hc+cc+2dc)+ann+duct+pa*cl
 function slider(a,r,L)
  u=sin(a);root=sqrt(L^2-r^2*u^2);sin(a/2)^2+r*u^2/(2(L+root)),u*(1+r*cos(a)/root)/2
 end
 p,dp=slider(2big(pi)*phase,pc,pr);d,dd=slider(2big(pi)*phase+lead*big(pi)/180,dc,dr)
 vh=ca*(hc+2dc*d)/base;vc=(ca*(cc+2dc*(1-d))+ann+duct+pa*(cl+2pc*p))/base
 dh=2dc*ca*dd/base*2big(pi)*spin;dv=2pc*pa*dp/base*2big(pi)*spin
 vh,vc,dh,dv-dh
end
function reference(data,t=BigFloat(0),x=nothing)
 phase,lead,spin,hb,cb,kh,kc,C,eta,th,tc,tr=BigFloat.(data)
 if x!==nothing;th,tc,tr=x;end
 cv=BigFloat(1.5);cp=BigFloat(2.5)
 vh,vc,dh,dc=geom(phase+spin*t,lead,spin);p=1/(vh/th+vc/tc);nh=p*vh/th;nc=p*vc/tc
 Qh=kh*(hb-th);Qc=kc*(cb-tc);Ah=Qh-cp*p*dh;Bc=Qc-cp*p*dc
 source=dest=exit=dp=dn=BigFloat(0)
 for sg in [1,-1]
  source,dest=sg==1 ? (tc,th) : (th,tc);exit=source+eta*(tr-source);hs=cp*source;he=cp*exit;hh,hc=sg==1 ? (he,hs) : (hs,he)
  dp,dn=[cv*vh -hh;cv*vc hc]\[Ah,Bc]
  sg*dn>=0&&break
 end
 reg=cp*(source-exit)*abs(dn);dhT=th*(dp/p+dh/vh-dn/nh);dcT=tc*(dp/p+dc/vc+dn/nc);drT=reg/C
 Sb=kh*(hb-th)^2/(hb*th)+kc*(cb-tc)^2/(cb*tc);Sr=cp*abs(dn)*(log(exit/source)+(source-exit)/tr);Sm=cp*abs(dn)*(log(dest/exit)+exit/dest-1)
 [vh,vc,dh,dc,p,nh,nc,Qh,Qc,p*(dh+dc),dn,reg,dp,dhT,dcT,drT,Sb,Sr,Sm,abs(dn)]
end
function integrate(d)
 c=BigFloat.(d[1:12]);duration=BigFloat(d[13]);x=[c[10:12]...;zeros(BigFloat,9)];n=512;h=duration/n
 function rhs(t,x)
  a=reference(c,t,x[1:3]);[a[14:16]...;a[8:12]...;a[17:20]...]
 end
 for i in 0:n-1
  t=i*h;a=rhs(t,x);b=rhs(t+h/2,x+h*a/2);d=rhs(t+h/2,x+h*b/2);e=rhs(t+h,x+h*d);x+=h*(a+2b+2d+e)/6
 end
 x
end
@testset "independent common-pressure two-zone" begin
 for row in eachline(joinpath(@__DIR__,"pancake-gamma-two-zone-rates.txt"))
  d,v=split(row,'|');a=reference(parsevec(d));b=parsevec(v)
  for (x,y) in zip(a,b);@test abs(Float64(x)-y)<=2e-10*max(abs(y),1e-10);end
 end
 for row in eachline(joinpath(@__DIR__,"pancake-gamma-two-zone-traces.txt"))
  d,v=split(row,'|');a=integrate(parsevec(d));b=parsevec(v)
  for(x,y)in zip(a,b);@test abs(Float64(x)-y)<=2e-6*max(abs(y),1);end
 end
end
