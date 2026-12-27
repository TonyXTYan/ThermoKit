//! Batch command. One model code per invocation, unpadded numeric CSV.
//! Reject a whole batch on error. The caller must never consume stale results.
use std::io::{self, BufRead, Write};
use thermokit::quantum_gr::{Model, Row};

fn main() -> Result<(), &'static str> {
    let mut args = std::env::args().skip(1);
    let model = args
        .next()
        .and_then(|x| x.parse().ok())
        .and_then(Model::from_code)
        .ok_or("expected a model code in 1..=14")?;
    let simd = match args.next().as_deref() {
        None => false,
        Some("--simd") => true,
        _ => return Err("expected --simd or no option"),
    };
    if args.next().is_some() {
        return Err("unexpected argument");
    }
    let (n, m) = model.shape();
    let input: Vec<Row> = io::stdin()
        .lock()
        .lines()
        .map(|line| {
            let line = line.map_err(|_| "read error")?;
            let mut fields = line.split(',');
            let mut row = [0.; 8];
            for x in &mut row[..n] {
                *x = fields
                    .next()
                    .and_then(|x| x.trim().parse().ok())
                    .ok_or("expected numeric row")?;
            }
            if fields.next().is_some() {
                return Err("extra field");
            }
            Ok(row)
        })
        .collect::<Result<_, _>>()?;
    let mut out = vec![[0.; 8]; input.len()];
    let paired = model.batch(&input, &mut out, simd)?;
    eprintln!("rows={} paired={paired}", input.len());
    let mut sink = io::BufWriter::new(io::stdout().lock());
    for row in out {
        for (i, x) in row[..m].iter().enumerate() {
            write!(sink, "{}{x:e}", if i == 0 { "" } else { "," }).map_err(|_| "write error")?;
        }
        writeln!(sink).map_err(|_| "write error")?;
    }
    sink.flush().map_err(|_| "write error")
}
