// Thermodynamic batch v1. Each invocation owns one independent input row.
// The host validates in binary64 and filters ill-conditioned inputs before
// packing. Bindings contain only inputs, outputs and the calculation selector.
struct Row {
    lo: vec4<f32>,
    hi: vec4<f32>,
}
@group(0) @binding(0) var<storage, read> source: array<Row>;
@group(0) @binding(1) var<storage, read_write> targetRows: array<Row>;
@group(0) @binding(2) var<uniform> model: u32;

// WGSL has no log1p. Use log(1+x)=2 atanh(x/(2+x)) near zero
// to retain small Gibbs weights and the entropy of almost pure states.
fn logOnePlus(x: f32) -> f32 {
    if abs(x) > 0.2 { return log(1.0 + x); }
    let u = x / (2.0 + x);
    let v = u * u;
    return 2.0 * u * (1.0 + v * (1.0/3.0 + v * (0.2 + v/7.0)));
}

fn binary(u: f32) -> f32 {
    let p = max(0.0, min(u, 1.0 - u));
    return -p * log(max(p, 1e-37)) - (1.0-p) * logOnePlus(-p);
}

fn entropy(r2: f32) -> f32 {
    return binary(0.5 * (1.0 - sqrt(r2)));
}

fn excited(x: f32) -> f32 {
    let w = exp(-x);
    return w / (1.0 + w);
}

fn occupation(x: f32) -> f32 {
    // Bernoulli expansion avoids catastrophic cancellation in the radio band.
    if x < 0.1 {
        return 1.0 / x - 0.5 + x * (1.0 / 12.0 - x * x / 720.0);
    }
    let w = exp(-x);
    return w / (1.0 - w);
}

fn gibbs(m: vec4<f32>) -> Row {
    let v = vec3<f32>(0.5 * (m.x - m.y), m.zw);
    let r = length(v);
    let w = exp(-2.0 * r);
    let high = w / (1.0 + w);
    var scale = 0.5 - r * r / 6.0;
    if r > 0.01 { scale = (0.5 - high) / r; }
    let delta = 2.0 * r * high;
    let s = logOnePlus(w);
    let shift = dot(v.yz, v.yz) / max(1e-35, r + abs(v.x));
    let lower = min(m.x, m.y) - shift;
    let small = high + scale * shift;
    return Row(vec4<f32>(small + scale*max(0.0, -2.0*v.x), -scale * v.yz,
                         small + scale*max(0.0, 2.0*v.x)),
               vec4<f32>(s - lower, 1.0 - 2.0 * high * (1.0 - high), s + delta, lower + delta));
}

fn dephase(u: Row) -> Row {
    let r = vec3<f32>(2.0 * u.lo.y, -2.0 * u.lo.z, 2.0 * u.lo.x - 1.0);
    let n = normalize(vec3<f32>(u.lo.w, u.hi.xy));
    let r2 = dot(r, r);
    let p = clamp(0.5 * (1.0 + dot(n, r)), 0.0, 1.0);
    let before = entropy(r2);
    let after = binary(p);
    let q = u.hi.z;
    let relative = -before - p * log(q) - (1.0 - p) * log(1.0 - q);
    return Row(vec4<f32>(before, 0.5 * (1.0 + r2), p, after),
               vec4<f32>(after - before, relative, 0.0, 0.0));
}

// The off-diagonal entries are sums of left amplitudes times conjugates.
fn marginal(a: vec4<f32>, b: vec4<f32>) -> vec3<f32> {
    return vec3<f32>(dot(a,a), dot(a,b),
                     dot(a, b.yxwz * vec4<f32>(-1.0, 1.0, -1.0, 1.0)));
}

fn reduction(u: Row) -> Row {
    let norm2 = dot(u.lo,u.lo) + dot(u.hi,u.hi);
    let a = marginal(u.lo,u.hi) / norm2;
    let b = marginal(vec4<f32>(u.lo.xy,u.hi.xy),vec4<f32>(u.lo.zw,u.hi.zw)) / norm2;
    // Both reduced determinants equal the squared modulus of the
    // normalised amplitude determinant. Use it near product states.
    let re = dot(u.lo, u.hi.zwxy * vec4<f32>(1.0,-1.0,-1.0,1.0)) / norm2;
    let im = dot(u.lo, u.hi.wzyx * vec4<f32>(1.0,1.0,-1.0,-1.0)) / norm2;
    let det = min(0.25, re*re + im*im);
    let small = 2.0*det / (1.0 + sqrt(1.0-4.0*det));
    return Row(vec4<f32>(a,b.x), vec4<f32>(b.yz, 1.0-2.0*det, binary(small)));
}

fn damp(u: Row) -> Row {
    let p = mix(u.lo.w, u.lo.x, u.hi.x);
    let off = sqrt(u.hi.x) * u.lo.yz;
    let r = vec3<f32>(2.0 * p - 1.0, 2.0 * off);
    let r2 = dot(r,r);
    return Row(vec4<f32>(p,off,0.5 * (1.0 + r2)),
               vec4<f32>(entropy(r2),p - u.lo.x,0.0,0.0));
}

fn work(v: vec4<f32>) -> Row {
    let x = exp(-v.x);
    let y = exp(-v.y);
    let stay = 1.0 - v.z;
    let p = vec4<f32>(stay, v.z, x * v.z, x * stay) / (1.0 + x);
    let mean = dot(p,vec4<f32>(0.0, v.y, -v.x, v.y - v.x));
    let delta = logOnePlus(x) - logOnePlus(y);
    let weighted = (stay + v.z * y + v.z + stay * y) / (1.0 + x);
    return Row(p, vec4<f32>(mean,delta,weighted,mean - delta));
}

fn otto(u: Row) -> Row {
    let hot = excited(u.lo.x / u.lo.z);
    let cold = excited(u.lo.y / u.lo.w);
    let a = u.hi.x;
    let b = u.hi.y;
    let d = a + (1.0 - a) * b;
    let p = (b * cold + (1.0 - b) * a * hot) / d;
    let next = (a * hot + (1.0 - a) * b * cold) / d;
    let dq = (hot - cold) * a * b / d;
    let qh = dq * u.lo.x;
    let qc = -dq * u.lo.y;
    return Row(vec4<f32>(p,next,qh,qc),
               vec4<f32>(dq * (u.lo.x - u.lo.y),dq * (u.lo.y/u.lo.w - u.lo.x/u.lo.z),0.0,0.0));
}

// Substitute t² = z(γ−1). Composite midpoint integration of a smooth
// Gaussian-weighted integrand is independent of the CPU Gauss rule.
fn juttner(z: f32) -> Row {
    var sums = vec4<f32>(0.0);
    var velocity = 0.0;
    const steps = 512u;
    const dt = 7.0 / f32(steps);
    for (var i = 0u; i < steps; i += 1u) {
        let t = (f32(i) + 0.5) * dt;
        let x = t * t;
        let root = sqrt(2.0 * z + x);
        let g = z + x;
        let w = x * exp(-x) * root * g;
        let speed = t * root / g;
        sums += w * vec4<f32>(1.0, x, x*x, speed * speed * g);
        velocity += w * speed;
    }
    let m = sums.yzw / sums.x;
    return Row(vec4<f32>(2.0 * dt * sums.x / (z*z*z), m.x, m.y - m.x*m.x, m.z/3.0),
               vec4<f32>(velocity / sums.x,0.0,0.0,0.0));
}

fn rate(m: f32, radius: f32) -> f32 {
    return sqrt((radius - 2.0 * m) / radius);
}

fn tolman(u: Row) -> Row {
    let n = vec2<f32>(rate(u.lo.x,u.lo.y),rate(u.lo.x,u.lo.z));
    let temp = u.lo.w / n;
    let gap = u.hi.xy / temp;
    let q = u.hi.zw;
    let ledger = dot(n,q);
    return Row(vec4<f32>(temp,excited(gap.x),excited(gap.y)),
               vec4<f32>(ledger,ledger/u.lo.w,-gap));
}

fn klein(u: Row) -> Row {
    let n = rate(u.lo.x,u.lo.y);
    let x = (n * u.hi.x - u.lo.w) / u.lo.z;
    let lp = -max(x,0.0) - logOnePlus(exp(-abs(x)));
    return Row(vec4<f32>(u.lo.zw/n,x,exp(lp)),vec4<f32>(lp,0.0,0.0,0.0));
}

fn transfer(v: vec4<f32>) -> Row {
    let g = v.x;
    let nu = v.z * 1e-12; // THz. Avoid powers of SI frequency in binary32.
    let b = 1.4744994647625416e-14 * occupation(47.99243073366221 * nu / v.y) * nu * nu * nu;
    let shifted = g * nu;
    let intensity = b * g * g * g;
    let perMicron = (intensity * (1e18 / 299792458.0)) * shifted * shifted;
    return Row(vec4<f32>(g * v.z, g * v.y, b, intensity),
               vec4<f32>(perMicron,g*g*g*g,0.0,0.0));
}

fn expand(v: vec4<f32>) -> Row {
    let ratio = 1.0 / v.x;
    let t = v.y * ratio;
    let occ = occupation(4.799243073366221e-11 * v.z / v.y);
    let cube = ratio*ratio*ratio;
    let energy = 7.565733250280005e-16*t*t*t*t;
    return Row(vec4<f32>(t,v.z * ratio,occ,cube),
               vec4<f32>(ratio*cube,20286846.03390705*t*t*t,energy,4.0*energy/(3.0*t)));
}

fn virial(v: vec4<f32>) -> Row {
    let k = 1.5 * v.x * v.y;
    let u = -v.z / v.w;
    return Row(vec4<f32>(k,u,k+u,2.0*k+u),
               vec4<f32>(-u/(3.0*v.x),u/2.0,-1.5*v.x,v.z/(3.0*v.x*v.y)));
}

fn interior(v: vec4<f32>) -> Row {
    let c = v.x;
    let x = v.y;
    let s = sqrt(1.0 - c);
    let radial = sqrt(1.0 - c*x*x);
    let d = 3.0*s - radial;
    let p = c * (1.0-x)*(1.0+x) / ((radial+s)*d);
    let central = c / ((1.0+s)*(3.0*s-1.0));
    return Row(vec4<f32>(x*x*x,d/2.0,p,-2.0*s*c*x/(radial*d*d)),
               vec4<f32>(central,radial,0.0,0.0));
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
    let i = gid.x;
    if i >= arrayLength(&source) { return; }
    let u = source[i];
    var result: Row;
    switch model {
        case 1u: { result = gibbs(u.lo); }
        case 2u: { result = dephase(u); }
        case 3u: { result = reduction(u); }
        case 4u: { result = damp(u); }
        case 5u: { result = work(u.lo); }
        case 6u: { result = otto(u); }
        case 7u: {
            let a = binary(u.lo.x);
            let b = binary(u.lo.y);
            result = Row(vec4<f32>(a,b,a-b,(a-b)*u.lo.z),vec4<f32>(0.0));
        }
        case 8u: { result = juttner(u.lo.x); }
        case 9u: { result = tolman(u); }
        case 10u: { result = klein(u); }
        case 11u: { result = transfer(u.lo); }
        case 12u: { result = expand(u.lo); }
        case 13u: { result = virial(u.lo); }
        case 14u: { result = interior(u.lo); }
        default: { return; }
    }
    targetRows[i] = result;
}
