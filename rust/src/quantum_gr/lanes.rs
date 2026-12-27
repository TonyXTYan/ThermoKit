//! Binary64 operations shared by the scalar and paired kernels. The target
//! selects the vector ISA at compile time. Transcendentals use scalar libm
//! per lane. Arithmetic, comparisons and square roots stay packed.
use super::{Model, Row};
use std::ops::{Add, Div, Mul, Neg, Sub};

pub(super) trait Real:
    Copy
    + From<f64>
    + Add<Output = Self>
    + Sub<Output = Self>
    + Mul<Output = Self>
    + Div<Output = Self>
    + Neg<Output = Self>
{
    fn max(self, b: Self) -> Self;
    fn sqrt(self) -> Self;
    fn map(self, f: fn(f64) -> f64) -> Self;
    // Rare ill-conditioned differences use compensated scalar arithmetic.
    fn map_lanes<const N: usize>(args: [Self; N], f: fn([f64; N]) -> f64) -> Self;
    fn if_positive(self, yes: Self, no: Self) -> Self;
    // Exact residuals of products and quotients require fused rounding.
    fn mul_add(self, b: Self, c: Self) -> Self;
    fn sq(self) -> Self {
        self * self
    }
    fn abs(self) -> Self {
        self.max(-self)
    }
    fn exp(self) -> Self {
        self.map(f64::exp)
    }
    fn log(self) -> Self {
        self.map(f64::ln)
    }
    fn log1p(self) -> Self {
        self.map(f64::ln_1p)
    }
}

impl Real for f64 {
    fn map_lanes<const N: usize>(args: [Self; N], f: fn([f64; N]) -> f64) -> Self {
        f(args)
    }
    fn if_positive(self, yes: Self, no: Self) -> Self {
        if self > 0. {
            yes
        } else {
            no
        }
    }
    fn mul_add(self, b: Self, c: Self) -> Self {
        self.mul_add(b, c)
    }
    fn max(self, b: Self) -> Self {
        self.max(b)
    }
    fn sqrt(self) -> Self {
        self.sqrt()
    }
    fn map(self, f: fn(f64) -> f64) -> Self {
        f(self)
    }
}

#[cfg(any(
    all(target_arch = "wasm32", target_feature = "simd128"),
    all(target_arch = "x86_64", target_feature = "sse2"),
    all(target_arch = "aarch64", target_feature = "neon")
))]
mod packed {
    use super::*;
    #[cfg(target_arch = "aarch64")]
    use core::arch::aarch64::{
        float64x2_t as V, vaddq_f64 as add, vdivq_f64 as div, vmaxq_f64 as max, vmulq_f64 as mul,
        vsqrtq_f64 as sqrt, vsubq_f64 as sub,
    };
    #[cfg(target_arch = "wasm32")]
    use core::arch::wasm32::{
        f64x2_add as add, f64x2_div as div, f64x2_max as max, f64x2_mul as mul, f64x2_sqrt as sqrt,
        f64x2_sub as sub, v128 as V,
    };
    #[cfg(target_arch = "x86_64")]
    use core::arch::x86_64::{
        __m128d as V, _mm_add_pd as add, _mm_div_pd as div, _mm_max_pd as max, _mm_mul_pd as mul,
        _mm_sqrt_pd as sqrt, _mm_sub_pd as sub,
    };

    #[derive(Clone, Copy)]
    struct Pair(V);
    impl Pair {
        fn new(x: f64, y: f64) -> Self {
            // SAFETY: the SIMD types are 128-bit vectors with no invalid bit
            // patterns. Reinterpret by value, never via an unaligned pointer.
            Self(unsafe { std::mem::transmute::<[f64; 2], V>([x, y]) })
        }
        fn array(self) -> [f64; 2] {
            // SAFETY: inverse of new. All binary64 bit patterns are valid.
            unsafe { std::mem::transmute::<V, [f64; 2]>(self.0) }
        }
    }
    impl From<f64> for Pair {
        fn from(x: f64) -> Self {
            Self::new(x, x)
        }
    }
    // SAFETY: the module is built only for targets with the selected
    // instructions available. Wasm intrinsics are themselves safe.
    macro_rules! op {
        ($trait:ident,$fn:ident) => {
            impl $trait for Pair {
                type Output = Self;
                #[allow(unused_unsafe)]
                fn $fn(self, b: Self) -> Self {
                    Self(unsafe { $fn(self.0, b.0) })
                }
            }
        };
    }
    op!(Add, add);
    op!(Sub, sub);
    op!(Mul, mul);
    op!(Div, div);
    impl Neg for Pair {
        type Output = Self;
        fn neg(self) -> Self {
            Self::from(0.) - self
        }
    }
    #[allow(unused_unsafe)]
    impl Real for Pair {
        fn map_lanes<const N: usize>(args: [Self; N], f: fn([f64; N]) -> f64) -> Self {
            let values = args.map(Pair::array);
            Self::new(f(values.map(|v| v[0])), f(values.map(|v| v[1])))
        }
        fn if_positive(self, yes: Self, no: Self) -> Self {
            let [x, y] = self.array();
            let [a, b] = yes.array();
            let [c, d] = no.array();
            Self::new(x.if_positive(a, c), y.if_positive(b, d))
        }
        fn mul_add(self, b: Self, c: Self) -> Self {
            let [x, y] = self.array();
            let [u, v] = b.array();
            let [p, q] = c.array();
            Self::new(x.mul_add(u, p), y.mul_add(v, q))
        }
        fn max(self, b: Self) -> Self {
            Self(unsafe { max(self.0, b.0) })
        }
        fn sqrt(self) -> Self {
            Self(unsafe { sqrt(self.0) })
        }
        fn map(self, f: fn(f64) -> f64) -> Self {
            let [x, y] = self.array();
            Self::new(f(x), f(y))
        }
    }
    pub(super) fn run(model: Model, input: &[Row], output: &mut [Row]) -> usize {
        for (src, dst) in input.chunks_exact(2).zip(output.chunks_exact_mut(2)) {
            let v = std::array::from_fn(|j| Pair::new(src[0][j], src[1][j]));
            let result = super::super::kernels::run(model, v);
            for (j, p) in result.iter().enumerate() {
                [dst[0][j], dst[1][j]] = p.array();
            }
        }
        input.len() & !1
    }
}

macro_rules! select {
    ($test:meta) => {
        pub(super) const AVAILABLE: bool = cfg!($test);
        #[cfg($test)]
        pub(super) fn pairs(model: Model, input: &[Row], output: &mut [Row]) -> usize {
            packed::run(model, input, output)
        }
        #[cfg(not($test))]
        pub(super) fn pairs(_: Model, _: &[Row], _: &mut [Row]) -> usize {
            0
        }
    };
}
select!(any(
    all(target_arch = "wasm32", target_feature = "simd128"),
    all(target_arch = "x86_64", target_feature = "sse2"),
    all(target_arch = "aarch64", target_feature = "neon")
));
