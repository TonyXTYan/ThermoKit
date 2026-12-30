//! Two-state jump trials with a finite proposal probability in each direction.
use super::{bounded, require};

#[derive(Clone, Copy, Debug)]
pub struct Trial {
    pub target: f64,
    pub proposal: f64,
    pub acceptance: f64,
}

impl Trial {
    fn realised(self) -> Result<f64, &'static str> {
        require(
            [self.target, self.proposal, self.acceptance]
                .iter()
                .all(|&x| bounded(x, 0., 1.)),
            "invalid trial probability",
        )?;
        let cap = self.proposal * self.acceptance;
        require(
            cap != 0. || self.target == 0. || self.proposal == 0. || self.acceptance == 0.,
            "transition capacity underflows",
        )?;
        Ok(self.target.min(cap))
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Balance {
    pub forward: f64,
    pub reverse: f64,
    pub missed_forward: f64,
    pub missed_reverse: f64,
    pub current: f64,
    /// Stationary probability of state zero, absent if every law is stationary.
    pub stationary: Option<f64>,
}

/// The initial mass of state zero is p. Forward means zero to one.
/// Each row has one possible jump. All unused probability stays put.
pub fn jump_balance(p: f64, forward: Trial, reverse: Trial) -> Result<Balance, &'static str> {
    require(bounded(p, 0., 1.), "invalid initial probability")?;
    let f = forward.realised()?;
    let r = reverse.realised()?;
    // Scale the fluxes together to retain a small net current.
    let scale = (1_u64 << 54) as f64;
    Ok(Balance {
        forward: f,
        reverse: r,
        missed_forward: forward.target - f,
        missed_reverse: reverse.target - r,
        current: (p * (f * scale) - (1. - p) * (r * scale)) / scale,
        stationary: (f + r > 0.).then(|| r / (f + r)),
    })
}

/// Fields 0 to 5 follow the struct order. A missing value or invalid argument gives NaN.
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn thermo_jump_balance(
    field: f64,
    p: f64,
    tf: f64,
    qf: f64,
    af: f64,
    tr: f64,
    qr: f64,
    ar: f64,
) -> f64 {
    let row = |target, proposal, acceptance| Trial {
        target,
        proposal,
        acceptance,
    };
    let Ok(b) = jump_balance(p, row(tf, qf, af), row(tr, qr, ar)) else {
        return f64::NAN;
    };
    match field {
        0. => b.forward,
        1. => b.reverse,
        2. => b.missed_forward,
        3. => b.missed_reverse,
        4. => b.current,
        5. => b.stationary.unwrap_or(f64::NAN),
        _ => f64::NAN,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn row(target: f64, proposal: f64) -> Trial {
        Trial {
            target,
            proposal,
            acceptance: 1.,
        }
    }
    #[test]
    fn unequal_clipping() {
        let f = row(0.2, 0.3);
        let r = row(0.4, 0.3);
        let v = jump_balance(2. / 3., f, r).unwrap();
        assert_eq!(v.stationary, Some(0.6));
        assert_eq!(v.missed_forward, 0.);
        assert!((v.current - 1. / 30.).abs() < 1e-15);
        assert!((v.missed_reverse - 0.1).abs() < 1e-15);
        let back = jump_balance(0.6, f, r).unwrap();
        assert!(back.current.abs() < 1e-15);
    }
    #[test]
    fn degenerate_and_invalid() {
        let atomic = row(f64::from_bits(1), 1.);
        assert_eq!(jump_balance(2. / 3., atomic, atomic).unwrap().current, 0.);
        let stay = row(1., 0.);
        assert_eq!(jump_balance(0., stay, stay).unwrap().stationary, None);
        for x in [-0.1, 1.1, f64::NAN, f64::INFINITY] {
            assert!(jump_balance(x, stay, stay).is_err());
            assert!(jump_balance(0., row(1., x), stay).is_err());
        }
        let tiny = Trial {
            target: 1.,
            proposal: 1e-200,
            acceptance: 1e-200,
        };
        assert!(jump_balance(1., tiny, stay).is_err());
    }
}
