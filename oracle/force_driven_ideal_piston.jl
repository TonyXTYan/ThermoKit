# Independent exact split model, 384-bit arithmetic, no native code.
using Test
function splitref(p)
    setprecision(384) do
        v,w,T,m,pe,k,d,h,Ta,duration=BigFloat.(p[1:10]);C=big"1.5";Q=W=D=S=big"0";count=2Int(p[11]);dt=duration/count
        for _ in 1:count
            for first in (true,false)
                if first
                    Tnew=Ta+(T-Ta)*exp(-h*dt/(2C));q=C*(Tnew-T);Q+=q;S+=C*log(Tnew/T)-q/Ta;T=Tnew
                end
                wn=w*exp(-d*dt/(2m));dd=m*(w*w-wn*wn)/2;D+=dd;S+=dd/Ta;w=wn
                if first
                    w+=dt/2*(T/v-pe-k*(v-1))/m;vn=v+dt*w
                    tn=T*(v/vn)^(BigFloat(2)/3);W+=C*(T-tn);T=tn;v=vn
                    w+=dt/2*(T/v-pe-k*(v-1))/m
                else
                    Tnew=Ta+(T-Ta)*exp(-h*dt/(2C));q=C*(Tnew-T);Q+=q;S+=C*log(Tnew/T)-q/Ta;T=Tnew
                end
            end
        end
        a,b,c=BigFloat.(p[1:3]);en=C*(T-c)+m*(w*w-b*b)/2+pe*(v-a)+k*((v-1)^2-(a-1)^2)/2
        Float64.([v,w,T,Q,W,D,S,en-Q+D])
    end
end
@testset "force-driven ideal piston split reference" begin
    for line in eachline(joinpath(@__DIR__,"force-driven-ideal-piston-fixtures.txt"))
        p=parse.(Float64,split(line,","));a=splitref(p)
        for (x,y) in zip(a,p[12:end])
            @test abs(x-y)<=1e-12*max(1,abs(x),abs(y))
        end
    end
end
