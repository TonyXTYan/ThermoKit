//! Headerless numeric CSV on standard input, one result triple per line.
use std::io::{self, BufRead, Write};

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

fn main() -> io::Result<()> {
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
