# Independent 1024-bit bracketed implicit root and hybrid thermal reference.
using Test
setprecision(BigFloat,1024)
parsevec(s)=parse.(Float64,split(s,','))
function motion(v)
 g,s,I,damp,load,a,w,f,dt=BigFloat.(v);A=g-s*f;c=damp+load
 G(d)=A*sin(a+d/2)*(d==0 ? 1 : sin(d/2)/(d/2))
 fn(d)=d*(1+c*dt/(2I))-dt*w+dt*dt*G(d)/(2I)
 if dt==0;d=BigFloat(0);omega=w
 else
  den=1+c*dt/(2I);center=dt*w/den;rad=dt*dt*abs(A)/(2I*den);lo=center-rad;hi=center+rad
  for _ in 1:400
   m=(lo+hi)/2;v=fn(m)
   if v==0;lo=hi=m;break;elseif v>0;hi=m;else;lo=m;end
  end
  d=(lo+hi)/2;omega=2d/dt-w
 end
 e=a+d;K=I*omega^2/2;U=g*(1-cos(e))+s*f*(1+cos(e));dK=I*(omega^2-w^2)/2;dU=A*(cos(a)-cos(e));mid=dt==0 ? 0 : d/dt
 [e,omega,d,-A*sin(e),U,K,dK,dU,damp*dt*mid^2,load*dt*mid^2]
end
function node(T,A,C,K,S,t)
 z=K*t/C;T+(K*(A-T)-S)*t/C*(z==0 ? 1 : -expm1(-z)/z)
end
function hybrid(data)
 h,b,wet,a,w,f,dt,rh,phase=BigFloat.(data)
 ambient,ch,cb,kh,kb,evap,latent,rate,sens,g,s,I,damp,load,tip,reset=BigFloat.([1.,1.,2.,.8,1.,.18,2.,3.,2.,.025,.08,.1,.025,.01,1.1,.2])
 er=evap*(1-rh);wt=er==0 ? BigFloat(0) : min(dt,wet/er);used=er*wt;qe=latent*used
 ht=node(h,ambient,ch,kh,latent*er,wt);ht=node(ht,ambient,ch,kh,0,dt-wt);bt=node(b,ambient,cb,kb,0,dt);Qh=ch*(ht-h)+qe;Qb=cb*(bt-b)
 price=2s*cos(a/2)^2;capacity=price*(1-f);work=paid=BigFloat(0)
 if phase==0&&capacity>0&&bt>ht
  time=dt
  for _ in 1:16
   se=ch*cb/(ch+cb)*log(bt/ht);tr=se*(-expm1(-rate*time*sens*(bt-ht)));h1=ht*exp(tr/ch);b1=bt*exp(-tr/cb);wk=-ch*(h1-ht)-cb*(b1-bt)
   if wk<=capacity
    if wk>0;ht=h1;bt=b1;f+=wk/price;work=paid=wk;end
    break
   end
   time*=BigFloat(.9)*capacity/wk
  end
 end
 e,omega,d,torque,U,K,dK,dU,D,W=motion([g,s,I,damp,load,a,w,f,dt]);release=BigFloat(0);event=0
 if phase==0&&abs(e)>=tip;release=2s*f*cos(e/2)^2;f=0;phase=1;event=1
 elseif phase==1&&(abs(e)<=reset||a*e<=0);phase=0;event=2;end
 [ht,bt,wet-used,e,omega,f,phase,event,Qh,Qb,qe,work,paid,D,W,release]
end
@testset "independent angular roots and hybrid steps" begin
 for (file,fun) in [("virtual-bird-angular-mechanics.txt",motion),("virtual-bird-angular-hybrid.txt",hybrid)]
  for line in eachline(joinpath(@__DIR__,file))
   data,v=split(line,'|');a=fun(parsevec(data));b=parsevec(v)
   for (x,y) in zip(a,b);@test abs(Float64(x)-y)<=2e-10*max(abs(y),1e-300);end
  end
 end
end
