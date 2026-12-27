// Headless batch selectors 15–31. Each invocation reads one eight-float row.
// The host checks physical domains and cancellation risks before conversion.
struct Row {
    lo: vec4<f32>,
    hi: vec4<f32>,
}
@group(0) @binding(0) var<storage, read> source: array<Row>;
@group(0) @binding(1) var<storage, read_write> targetRows: array<Row>;
@group(0) @binding(2) var<uniform> model: u32;

const pi = 3.141592653589793;
const tau = 2.0 * pi;

// WGSL has neither expm1 nor log1p. These series are for non-negative
// exponents and small thermal weights respectively.
fn loss(x: f32) -> f32 {
    if x > 0.2 { return 1.0 - exp(-x); }
    return x*(1.0-x*(0.5-x*(1./6.-x*(1./24.-x*(1./120.-x*(1./720.-x/5040.))))));
}

fn logOnePlus(x: f32) -> f32 {
    if abs(x) > 0.2 { return log(1.0+x); }
    let u = x/(2.0+x);
    let v = u*u;
    return 2.0*u*(1.0+v*(1./3.+v*(0.2+v/7.)));
}

fn planck(x: f32) -> f32 {
    if x == 0.0 { return 1.0; }
    return x/loss(x);
}

fn fermi(x: f32) -> f32 {
    let w = exp(-abs(x));
    return select(1.0, w, x > 0.0)/(1.0+w);
}

// Difference exp(-a) - exp(-b), including the strip midpoint.
fn difference(a: f32, b: f32) -> f32 {
    return sign(b-a)*exp(-min(a,b))*loss(abs(a-b));
}

// Some adapters implement trigonometric functions with visible phase
// error. Reduce |angle| ≤ 12 to the nearest quadrant with a split π/2.
// The omitted terms on [−π/4,π/4] are below one binary32 ulp.
fn rotation(angle: f32) -> vec2<f32> {
    let n = round(angle * (2./pi));
    let x = (angle-n*1.57080078125)+n*0.000004454455103380769;
    let v = x*x;
    let s = x*(1.-v*(1./6.-v*(1./120.-v*(1./5040.-v*(1./362880.-v/39916800.)))));
    let c = 1.-v*(0.5-v*(1./24.-v*(1./720.-v*(1./40320.-v/3628800.))));
    switch (i32(n) & 3) {
        case 1: { return vec2(-s,c); }
        case 2: { return vec2(-c,-s); }
        case 3: { return vec2(s,-c); }
        default: { return vec2(c,s); }
    }
}

fn kms(v: vec4<f32>) -> Row {
    let x = v.x*v.y;
    let norm = 1.0 + exp(-x);
    let phase = rotation(v.y*v.z);
    let c = phase.x;
    let s = phase.y;
    let im = s*loss(x)/norm;
    let a = v.y*v.w;
    let b = v.y*(v.x-v.w);
    return Row(vec4(c,im,c*(exp(-a)+exp(-b))/norm,s*difference(a,b)/norm),vec4(c,-im,0.,0.));
}

fn balance(v: vec4<f32>) -> Row {
    let x = v.x*v.y;
    let q = fermi(x);
    let up = v.z*q;
    let down = v.z*(1.0-q);
    let a = up*(1.-v.w);
    let b = down*v.w;
    let affinity = log((1.-v.w)/v.w)-x;
    let j = select(-b,a,affinity>0.)*loss(abs(affinity));
    return Row(vec4(q,up,down,a),vec4(b,j,affinity,j*affinity));
}

fn master(u: Row) -> Row {
    let v = u.lo;
    let q = fermi(v.x*v.y);
    let p = u.hi.x;
    let x = v.z*v.w;
    let keep = exp(-x);
    let shift = loss(x);
    let r = keep*p+shift*q;
    let phase = rotation(v.y*v.w);
    let z = exp(-0.5*x)*(phase.x*u.hi.yz+phase.y*vec2(-u.hi.z,u.hi.y));
    let delta = keep*(p-q);
    // Scale the Bloch-vector difference before squaring a cold tail.
    let scale = max(1.e-35,max(abs(delta),max(abs(z.x),abs(z.y))));
    return Row(vec4(r,z,v.y*shift*(q-p)),
               vec4(r*r+(1.-r)*(1.-r)+2.*dot(z,z),scale*length(vec3(delta,z)/scale),-v.z*delta,0.));
}

fn fdt(v: vec4<f32>) -> Row {
    let x = (v.y-abs(v.w))*(v.y+abs(v.w));
    let y = v.z*v.w;
    let norm = x*x+y*y;
    let r = v.x*v.w;
    let hi = (2.*v.z/norm)*(planck(abs(r))/v.x);
    let lo = hi*exp(-abs(r));
    return Row(vec4(x/norm,y/norm,select(lo,hi,r>0.),select(hi,lo,r>0.)),
               vec4(0.5*(hi+lo),-r,0.,0.));
}

fn distribution(u: Row) -> Row {
    let v = u.lo;
    let b = u.hi.x;
    let e = length(v.xyz);
    let big = e+abs(v.y);
    let small = dot(v.xz,v.xz)/big;
    let plus = select(small,big,v.y>0.);
    let minus = select(big,small,v.y>0.);
    let a = plus*exp(-b);
    let d = minus*exp(b);
    let ep = select(0.5*(a+d),e,b==0.);
    let xp = select(0.5*(a-d),v.y,b==0.);
    let rest = 0.5*(plus*exp(-v.w)+minus*exp(v.w));
    let rp = 0.5*(a*exp(b-v.w)+d*exp(v.w-b));
    let logWeight = u.hi.y*(u.hi.z-rest);
    return Row(vec4(e,ep,xp,rest),vec4(rp,ep/e,logWeight,exp(logWeight)));
}

fn sinhAccurate(x: f32) -> f32 {
    return sign(x)*0.5*exp(abs(x))*loss(2.*abs(x));
}

fn stress(v: vec4<f32>) -> Row {
    let s = sinhAccurate(v.w);
    let c = cosh(v.w);
    let h = v.y+v.z;
    let bulk = h*s*s;
    return Row(vec4(v.x*c,v.x*s,v.y+bulk,h*s*c),
               vec4(v.z+bulk,v.z,v.y-3.*v.z,v.y*v.y+3.*v.z*v.z));
}

fn collision(u: Row) -> Row {
    let v = u.lo;
    let n = dot(v,vec4(1.0));
    let ab = v.x*v.y;
    let cd = v.z*v.w;
    let delta = ab-cd;
    let j = u.hi.x*delta;
    let exponent = u.hi.x*u.hi.y*n;
    let relax = loss(exponent)/n;
    let g = exp(-exponent)*v+relax*(v+v.zzxx)*(v+v.wwyy);
    return Row(g,vec4(j,j*log(ab/cd),n*length(u.hi.zw),relax*delta));
}

fn gas(u: Row) -> Row {
    let v = u.lo;
    let e = length(v.xy);
    let x = ((v.x-v.w)+v.y*v.y/(e+v.x))/v.z;
    let w = exp(-abs(x));
    var f = fermi(x);
    var factor = fermi(-x);
    var entropy = abs(x)*w/(1.0+w)+logOnePlus(w);
    if u.hi.x > 0. {
        let denom = loss(x);
        f = w/denom;
        factor = 1./denom;
        var logZ = -log(denom);
        if x > 1. { logZ = -logOnePlus(-w); }
        entropy = x*f+logZ;
    }
    let dn = v.y*v.y*f/(2.*pi*pi);
    return Row(vec4(e,f,factor,f*factor), vec4(entropy,dn,dn*e,dn*(v.y*v.y/(3.*e))));
}

fn propagator(v: vec4<f32>) -> Row {
    let x = v.x*v.y;
    let a = v.y*v.w;
    let b = v.y*(v.x-v.w);
    let scale = 0.5/loss(x);
    let gb = scale*(exp(-a)+exp(-b))/v.y;
    let dt = select(v.x-v.w,v.w,v.z>0.);
    let gf = -exp(-abs(v.z)*dt)/(1.+exp(-abs(v.z)*v.x));
    return Row(vec4(gb,scale*difference(b,a),gf,-v.z*gf),
               vec4(exp(-x)/loss(x),fermi(v.x*v.z),0.,0.));
}

fn matsubara(v: vec4<f32>) -> Row {
    let b = tau*v.w/v.x;
    let f = pi*(2.*v.w+1.)/v.x;
    let r = v.z*v.z+f*f;
    return Row(vec4(b,f,1./(b*b+v.y*v.y),-v.z/r),vec4(-f/r,0.,0.,0.));
}

fn photons(v: vec4<f32>) -> Row {
    let x = v.y/v.x;
    let t3 = v.x*v.x*v.x;
    let n = (2.*1.202056903159594/(pi*pi))*t3;
    let heat = (4.*pi*pi/15.)*t3;
    let energy = 0.25*heat*v.x;
    let dn = (v.y*v.x/(pi*pi))*planck(x)*exp(-x);
    return Row(vec4(n,energy,energy/3.,heat/3.),vec4(heat,dn,v.y*dn,energy/4.));
}

fn vacuum(v: vec4<f32>) -> Row {
    let u = 0.5*v.x*v.y;
    let sh = sinhAccurate(u);
    var distance = v.y;
    if u != 0. { distance = v.y*(sh/u); }
    let k = 1./(tau*tau);
    let w = -k/(distance*distance);
    let w0 = -k/(v.y*v.y);
    var diff = w-w0;
    if abs(u) < 0.4 {
        // Subtract the common pole before rounding the individual fields.
        let t = u*u;
        diff = k*0.25*v.x*v.x*(1./3.-t*(1./15.-t*(2./189.-t*(1./675.-t*2./10395.))));
    }
    return Row(vec4(distance*cosh(u),distance*sh,distance*distance,w), vec4(w0,diff,0.,0.));
}

fn detector(u: Row) -> Row {
    let v = u.lo;
    let temp = v.x/tau;
    let norm = v.z*v.z/tau;
    var up = 0.;
    if temp > 0. {
        let x = v.y/temp;
        up = norm*temp*planck(x)*exp(-x);
    }
    let down = up+norm*v.y;
    let rate = up+down;
    let q = up/rate;
    let p = u.hi.x;
    let x = rate*v.w;
    return Row(vec4(up,down,rate,q),
               vec4(exp(-x)*p+loss(x)*q,v.y*loss(x)*(q-p),temp,0.));
}

fn rindler(v: vec4<f32>) -> Row {
    let lapse = v.x*v.y;
    let y = v.y*v.z;
    let temp = 1./(tau*v.x);
    return Row(vec4(lapse,1./v.x,temp,v.y/tau),
               vec4(v.x*sinhAccurate(y),v.x*cosh(y),lapse*v.z,fermi(v.w/temp)));
}

fn hawking(v: vec4<f32>) -> Row {
    let k = 0.25/v.x;
    let temp = k/tau;
    let lapse = sqrt((v.y-2.*v.x)/v.y);
    let a = v.x/(v.y*v.y*lapse);
    let x = v.z/temp;
    return Row(vec4(k,temp,lapse,temp/lapse),vec4(a,a/tau,v.z/lapse,exp(-x)/loss(x)));
}

fn area(v: vec4<f32>) -> Row {
    let k = 4.*pi;
    let s = k*v.x*v.x;
    let m = v.x+v.y;
    return Row(vec4(4.*s,s,1./(8.*pi*v.x),-2.*s),
               vec4(k*m*m,k*v.y*(v.x+m),2.*k*v.x*v.y,0.));
}

fn evaporation(v: vec4<f32>) -> Row {
    let m = v.x;
    let c = v.y;
    let f = v.w;
    let delta = (m-c)*(m*m+m*c+c*c);
    let t = delta/(3.*v.z);
    var r = pow((1.-f)*m*m*m+f*c*c*c, 1./3.);
    if f == 0. { r = m; }
    if f == 1. { r = c; }
    let emitted = f*delta/(m*m+m*r+r*r);
    return Row(vec4(t,t*f,r,1./(8.*pi*r)),
               vec4(v.z/(r*r),emitted,-4.*pi*emitted*(m+r),(1.-f)*t));
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if i >= arrayLength(&source) { return; }
    let u = source[i];
    var result: Row;
    switch model {
        case 15u: { result = kms(u.lo); }
        case 16u: { result = balance(u.lo); }
        case 17u: { result = master(u); }
        case 18u: { result = fdt(u.lo); }
        case 19u: { result = distribution(u); }
        case 20u: { result = stress(u.lo); }
        case 21u: { result = collision(u); }
        case 22u: { result = gas(u); }
        case 23u: { result = propagator(u.lo); }
        case 24u: { result = matsubara(u.lo); }
        case 25u: { result = photons(u.lo); }
        case 26u: { result = vacuum(u.lo); }
        case 27u: { result = detector(u); }
        case 28u: { result = rindler(u.lo); }
        case 29u: { result = hawking(u.lo); }
        case 30u: { result = area(u.lo); }
        case 31u: { result = evaporation(u.lo); }
        default: { return; }
    }
    targetRows[i] = result;
}
