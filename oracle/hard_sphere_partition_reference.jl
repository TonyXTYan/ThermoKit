# Independent rational finite-mass planar event schedule, opposite chambers.
using Test
const R=Rational{BigInt}
function solve(a)
    n=Int(a[1]);L=a[2:4];M,X,V,lo,hi=a[5:9];dt=a[10];t=R(0)
    masses=R[];radii=R[];sides=Int[];pos=Vector{R}[];vel=Vector{R}[]
    for i in 1:n
        r=a[11+9(i-1):19+9(i-1)];push!(masses,r[1]);push!(radii,r[2]);push!(sides,Int(r[3]));push!(pos,r[4:6]);push!(vel,r[7:9])
    end
    wi=zeros(R,6);pi=zeros(R,2);si=zeros(R,2);events=0
    while t<dt
        cs=Tuple{R,Int,Int}[]
        function add(g,c,i,w)
            if c>0
                d=g/c
                if 0<=d<=dt-t;push!(cs,(d,i,w));end
            end
        end
        for i in 1:n
            for k in 1:3
                add(pos[i][k]-radii[i],-vel[i][k],i,2k-1)
                add(L[k]-radii[i]-pos[i][k],vel[i][k],i,2k)
            end
            add(sides[i]*(pos[i][1]-X)-radii[i],sides[i]*(V-vel[i][1]),i,7+(sides[i]>0))
        end
        add(X-lo,-V,0,9);add(hi-X,V,0,10);sort!(cs)
        d=isempty(cs) ? dt-t : cs[1][1]
        for i in 1:n;pos[i].+=d.*vel[i];end
        X+=d*V;t+=d
        if isempty(cs);break;end
        _,i,w=cs[1];events+=1
        if w>=9;si[w-8]+=2M*abs(V);V=-V
        elseif w>=7
            m=masses[i];j=-2*(vel[i][1]-V)/(1/m+1/M)
            vel[i][1]+=j/m;V-=j/M;pi[w-6]+=abs(j)
        else
            k=(w+1)÷2;wi[w]+=2masses[i]*abs(vel[i][k]);vel[i][k]=-vel[i][k]
        end
    end
    [X,V,events,wi...,pi...,si...,[z for i in 1:n for z in vcat(pos[i],vel[i])]...]
end
@testset "exact rational 3D moving partition event references" begin
    for line in eachline(joinpath(@__DIR__,"hard-sphere-partition-fixtures.txt"))
        a=parse.(Float64,split(line));n=Int(a[1]);got=solve(R.(a));ref=a[11+9n:end]
        for (x,y) in zip(got,ref)
            @test Float64(x)==y
        end
    end
end
