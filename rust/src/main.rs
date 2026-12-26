//! Headerless numeric CSV on standard input, one result triple per line.
use std::io::{self, BufRead, Read, Write};

fn parse(line: &str) -> thermokit::Output {
    let mut fields = line.split(',').map(str::trim);
    let id = fields
        .next()
        .and_then(|s| s.parse().ok())
        .ok_or("expected a model id")?;
    let mut p = [0.0; 7];
    for x in &mut p {
        *x = fields
            .next()
            .and_then(|s| s.parse().ok())
            .ok_or("expected seven numbers")?;
    }
    if fields.next().is_some() {
        return Err("extra field");
    }
    thermokit::evaluate(id, p)
}

// The grid mode reads and writes one byte per site. Keeping the grid on
// stdin permits full-size comparisons without a long command line.
fn lattice(args: &[String]) -> io::Result<()> {
    let invalid = |reason| io::Error::new(io::ErrorKind::InvalidInput, reason);
    let [side, seed, step, count, limits @ ..] = args else {
        return Err(invalid(
            "expected side, seed, step, count and five thresholds",
        ));
    };
    let number = |_| invalid("expected an unsigned integer");
    let mut thresholds = [0; 5];
    if limits.len() != thresholds.len() {
        return Err(invalid("expected five thresholds"));
    }
    for (p, arg) in thresholds.iter_mut().zip(limits) {
        *p = arg.parse().map_err(number)?;
    }
    let mut cells = Vec::new();
    io::stdin().read_to_end(&mut cells)?;
    thermokit::lattice::sweep(
        side.parse().map_err(number)?,
        &mut cells,
        thresholds,
        seed.parse().map_err(number)?,
        step.parse().map_err(number)?,
        count.parse().map_err(number)?,
    )
    .map_err(invalid)?;
    io::stdout().write_all(&cells)
}

fn main() -> io::Result<()> {
    if std::env::args().nth(1).as_deref() == Some("--lattice") {
        return lattice(&std::env::args().skip(2).collect::<Vec<_>>());
    }
    let mut out = io::stdout().lock();
    for (i, line) in io::stdin().lock().lines().enumerate() {
        let [x, y, z] = parse(&line?).map_err(|why| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                format!("line {}: {why}", i + 1),
            )
        })?;
        writeln!(out, "{x},{y},{z}")?;
    }
    Ok(())
}
