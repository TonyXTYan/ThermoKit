# Independent high-precision reference; no runtime dependency on JS/Rust.
using Test
setprecision(BigFloat, 384)
parsevals(s) = [x=="-" ? nothing : parse(Float64,x) for x in split(s,',')]
stored(s) = BigFloat.(parsevals(s))
function checkvals(a,b)
    @test length(a)==length(b)
    for (x,y) in zip(a,b)
        if y===nothing
            @test x===nothing || !isfinite(Float64(x))
        else
            @test x!==nothing && isfinite(Float64(x)) &&
               abs(Float64(x)-y)<=max(8*nextfloat(0.0),abs(y)*3e-10,abs(y)<1e-90 ? 0.0 : 1e-13)
        end
    end
end
sym(a,b,c,d,e,f)=[a,b,c,b,d,e,c,e,f]
@testset "44 thermodynamic reference fixtures, 384 bits" begin
    lines=readlines(joinpath(@__DIR__,"thermodynamic-potentials-fixtures.txt"))
    @test length(lines)==44
    for line in lines
        f=split(line,'|'); kind,name=f[1:2]; args=stored(f[3])
        @testset "$kind $name" begin
        if kind=="I"
            t,v,n,c,t0,v0,s0=args
            s=s0+c*log(t/t0)+log(v/(n*v0));p=n*t/v;mu=t*(c+1-s)
            checkvals([n*s,p,mu],parsevals(f[4]))
            hu=sym(t/(c*n),-t/(c*v),t*(1-s)/(c*n),p/v*(1+1/c),-mu/(c*v),t*(c+(1-s)^2)/(c*n))
            hh=sym(t/((c+1)*n),t/((c+1)*p),-s*t/((c+1)*n),-v/p*c/(c+1),mu/((c+1)*p),s^2*t/((c+1)*n))
            hf=sym(-c*n/t,-n/v,1-s,p/v,-t/v,t/n)
            hg=sym(-(c+1)*n/t,n/p,-s,-v/p,t/p,0)
            for (j,a) in enumerate(([c*n*t,t,-p,mu,hu...],[(c+1)*n*t,t,v,mu,hh...],[n*t*(c-s),-n*s,-p,mu,hf...],[n*mu,-n*s,v,mu,hg...]))
                checkvals(a,parsevals(f[4+j]))
            end
        elseif kind=="M"
            x,t,n,a,b,w=args
            la=x==0 ? nothing : log(x); lb=x==1 ? nothing : log1p(-x)
            h=-((la===nothing ? 0 : x*la)+(lb===nothing ? 0 : (1-x)*lb))
            function component(l,q,m)
                l===nothing && return [nothing,0,nothing,nothing]
                logact=l+w/t*q^2; ar=abs(logact)<1000 ? exp(logact) : (logact>0 ? nothing : 0)
                d=t*l+w*q^2
                [logact,ar===nothing || Float64(ar)==0 ? nothing : ar,d,m+d]
            end
            gi=-t*h;ge=w*x*(1-x);g=gi+ge
            checkvals([component(la,1-x,a)...,component(lb,x,b)...,h,n*h,gi,ge,g,n*gi,n*ge,n*g,n*(x*a+(1-x)*b+g),x==0||x==1 ? nothing : t/(x*(1-x))-2*w],parsevals(f[4]))
        elseif kind=="B"
            chi=args[1];s=b=y=nothing;status="single-phase"
            if abs(chi-2)<=64*big(2.)^(-52)*max(2,abs(chi))
                status="critical-unresolved"
            elseif chi>2
                s=1/chi/(1+sqrt(1-2/chi))
                if chi>700
                    status="binodal-unresolved"
                else
                    status="coexistence";lo=BigFloat(0);hi=chi
                    for _ in 1:400
                        m=(lo+hi)/2
                        if m/tanh(m/2)>chi;hi=m;else;lo=m;end
                    end
                    y=(lo+hi)/2;b=1/(1+exp(y))
                end
            end
            @test status==f[4]
            checkvals([s,b,y],parsevals(f[5]))
        elseif kind=="G"
            e,mu,t,n=args;x=(e-mu)/t;l=log1p(exp(-abs(x)));lp=x>=0 ? -x-l : -l;lh=x>=0 ? -l : x-l;g=n*min(0,e-mu);r=-n*t*l
            checkvals([x,exp(lp),lp,n*exp(lp),n*exp(lp+lh),n*(max(0,-x)+l),g+r,r,g,n*exp(lp+lh)/t],parsevals(f[4]))
        else
            na,nb,la,lb,t=args
            lfact(n)=sum(log(BigFloat(i)) for i in 1:Int(n);init=BigFloat(0))
            a=lfact(na);b=lfact(nb);l=na*la+nb*lb-a-b
            checkvals([l,-t*l,a,b,lfact(na+nb)-a-b,t*(log(na+1)-la),t*(log(nb+1)-lb),na==0 ? nothing : t*(log(na)-la),nb==0 ? nothing : t*(log(nb)-lb)],parsevals(f[4]))
        end
        end
    end
end
