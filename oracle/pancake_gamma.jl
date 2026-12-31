# Independent BigFloat direct geometry and frozen-panel recurrence reference.
setprecision(384)
using Test
const R=BigFloat(Float64(6.02214076e23*1.380649e-23))
function geo(c,t)
 rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct,lead=c[1:13]
 slider(t,r,l)=begin
   proj=sqrt(l*l-(r*sin(t))^2)
   ((l+r-r*cos(t)-proj)/(2r),sin(t)*(1+r*cos(t)/proj)/2)
 end
 p,pd=slider(t,pc,pr); d,dd=slider(t+lead*big(pi)/180,dc,dr)
 A=big(pi)*rc^2*1000; AP=big(pi)*rp^2*1000
 hg=hc+2dc*d; cg=cc+2dc*(1-d); pg=cl+2pc*p
 vh=A*hg; ccvol=A*cg; vp=AP*pg; ann=big(pi)*(rc^2-rd^2)*th*1000
 vc=ccvol+vp+ann+duct; v=vh+vc; dh=2dc*A*dd; dv=2pc*AP*pd; fh=vh/(vh+ccvol)
 [p,d,hg,cg,pg,vh,ccvol,vp,ann,duct,v,vc,dh,dv-dh,dv,fh,1-fh]
end
function state(c,t)
 g=geo(c,t); h,k,n=c[end-2:end]; vh,vc,v,dh,dc,dv=g[[6,12,11,13,14,15]]
 den=vh/h+vc/k; p=n*R/den
 flow=n*((dh/h)*den-(vh/h)*(dh/h+dc/k))/den^2
 vcat(g,[p,p*v/(n*R),p*vh/(R*h),p*vc/(R*k),flow,p*dv,p*dh])
end
function ideal(c)
 h,k,n=c[end-2:end]; N=2048; dt=2big(pi)/N
 q=zero(BigFloat); w=zero(BigFloat)
 for i=0:N
   s=state(c,i*dt); weight=i==0 || i==N ? 1 : isodd(i) ? 4 : 2
   w+=weight*s[end-1]; q+=weight*s[end]
 end
 w*=dt/3;q*=dt/3
 if c[13]==0 || abs(c[13])==180
   w=q=zero(BigFloat)
 end
 if h==k; w=zero(BigFloat); end
 [w,q,w-q,1-k/h]
end
function finite(c,ctl,N)
 rpm,kh,kc,leak,ins=ctl; hot,cold,n=c[end-2:end]
 C=big"2.5"*n*R; period=60/rpm; step=2big(pi)/N; dt=period/N
 panels=[]; A=one(BigFloat); B=zero(BigFloat)
 for i=0:N-1
   v0=geo(c,i*step)[11];v1=geo(c,(i+1)*step)[11]; m=geo(c,(i+big"0.5")*step)
   a=log(v1/v0)/big"2.5"; bh=kh*m[16]*dt/C; bc=kc*m[17]*dt/C; z=a+bh+bc
   e=exp(-z); p1=iszero(z) ? one(z) : -expm1(-z)/z; p2=iszero(z) ? big"0.5" : (z+expm1(-z))/z^2
   s=bh*hot+bc*cold; A*=e; B=B*e+s*p1;push!(panels,(a,bh,bc,e,p1,p2,s))
 end
 start=kh==kc==0 ? ins : B/(1-A)
 t=start; lo=hi=t; w=qh=qc=zero(BigFloat)
 for (a,bh,bc,e,p1,p2,s) in panels
   avg=t*p1+s*p2;w+=C*a*avg;qh+=C*bh*(hot-avg);qc+=C*bc*(cold-avg)
   t=t*e+s*p1;lo=min(lo,t);hi=max(hi,t)
 end
 entropy=C*log(t/start)-qh/hot-qc/cold
 if kh==kc==0;w=qh=qc=entropy=zero(BigFloat);end
 leakH=leak*(hot-cold)*period
 [start,t,lo,hi,w,qh,qc,qh+leakH,qc-leakH,entropy,entropy+leakH*(1/cold-1/hot),leakH]
end
parsed(s)=BigFloat.(parse.(Float64,split(s,',')))
@testset "Independent pancake gamma reference" begin
 for line in eachline(joinpath(@__DIR__,"pancake-gamma-fixtures.txt"))
   kind,name,raw,controls,expected=split(line,'|'); c=parsed(raw); ctl=parsed(controls); expect=parsed(expected)
   # Continuous ODE is independently solved by Python; Julia convergence
   # against it uses frozen panels at different refinements.
   if kind=="C"
     fa=finite(c,ctl,256);fb=finite(c,ctl,512);fc=finite(c,ctl,1024)
     for (i,j) in [(1,1),(2,2),(5,3),(6,4),(7,5),(10,6)]
       @test isapprox(fc[i],expect[j];rtol=big"3e-4",atol=big"1e-8")
     end
     @test abs(fb[5]-expect[3]) < abs(fa[5]-expect[3])
     @test abs(fc[5]-expect[3]) < abs(fb[5]-expect[3])
     continue
   end
   actual=kind=="S" ? state(c,ctl[1]==360 ? zero(BigFloat) : ctl[1]*big(pi)/180) :
          kind=="I" ? ideal(c) : finite(c,ctl[1:5],2Int(ctl[6]))
   @test length(actual)==length(expect)
   for (x,y) in zip(actual,expect)
     @test isapprox(x,y;rtol=big"2e-11",atol=big"5e-13")
   end
 end
end
