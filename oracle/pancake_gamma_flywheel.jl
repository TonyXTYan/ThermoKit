# Independent high precision direct projection and RK4 reference.
using Test
function geometry(q,lead)
    rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct=BigFloat.((.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005))
    function slider(t,r,l)
        pr=sqrt(l*l-(r*sin(t))^2)
        (l+r-r*cos(t)-pr)/(2r),sin(t)*(1+r*cos(t)/pr)/2
    end
    theta=2big(pi)*q;p,dp=slider(theta,pc,pr);d,_=slider(theta+lead*big(pi)/180,dc,dr)
    A=big(pi)*rc^2*1000;AP=big(pi)*rp^2*1000;ann=big(pi)*(rc^2-rd^2)*th*1000
    hv=A*(hc+2dc*d);cv=A*(cc+2dc*(1-d));V=hv+cv+ann+duct+AP*(cl+2pc*p)
    dV=isinteger(2q) ? BigFloat(0) : 2big(pi)*2pc*AP*dp
    V,dV,hv/(hv+cv)
end
function rkref(p)
    setprecision(384) do
        y=vcat(BigFloat.(p[1:3]),zeros(BigFloat,6))
        lead,Th,Tc,H,K,I,Pe,F,L=BigFloat.(p[4:12]);steps=2Int(p[end]);dt=BigFloat(p[end-1])/steps;base=geometry(BigFloat(0),lead)[1]
        function rhs(y)
            q,w,t=y[1:3];V,dV,f=geometry(q,lead);v=V/base;dv=dV/base;pp=t/v
            qh=H*f*(Th-t);qc=K*(1-f)*(Tc-t);W=pp*dv*w;D=F*w*w;load=L*w*w
            S=H*f*(Th-t)^2/(Th*t)+K*(1-f)*(Tc-t)^2/(Tc*t)+D/Tc
            [w,((pp-Pe)*dv-(F+L)*w)/I,(qh+qc-W)/big"2.5",qh,qc,W,D,load,S]
        end
        for _ in 1:steps
            a=rhs(y);b=rhs(y+dt/2*a);c=rhs(y+dt/2*b);d=rhs(y+dt*c)
            y+=dt/6*(a+2b+2c+d)
        end
        Float64.(y)
    end
end
@testset "independent virtual Gamma flywheel" begin
    for line in eachline(joinpath(@__DIR__,"pancake-gamma-flywheel-fixtures.txt"))
        p=parse.(Float64,split(line,","));z=rkref(p[1:14])
        for (x,y) in zip(z,p[15:end])
            @test abs(x-y)<=1e-12*max(1,abs(x),abs(y))
        end
    end
end
