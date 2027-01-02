"""Check or refresh only the three reference columns in models.csv."""
import argparse
import csv
from decimal import Decimal, localcontext
from pathlib import Path

from sympy_models import evaluate

FILE = Path(__file__).with_suffix(".csv")
HEADER = "id,a,b,c,d,e,f,g,x,y,z".split(",")
ARITY = (7, 6, 7, 3, 5, 4, 5, 2, 3, 3, 4, 3, 4, 4, 6, 3, 2, 3, 4, 4, 1, 2, 3, 3, 2, 3, 6, 5, 5, 7, 7, 7, 7, 6, 7, 7, 3, 2, 6, 5, 4, 6)
# Significant digits in the table. The engines that run by themselves are integrated
# with a checked error, and have fewer.
DIGITS = {30: 14, 31: 14, 32: 14}


def reference_rows(rows):
    seen = set()
    for number, row in enumerate(rows, 2):
        if len(row) != len(HEADER):
            raise ValueError(f"Wrong field count on line {number}")
        key = tuple(Decimal(x) for x in row[:8])
        if not all(v.is_finite() for v in key) or key in seen:
            raise ValueError(f"Duplicate or invalid input on line {number}")
        model = int(row[0])
        if model not in range(1, len(ARITY)+1) or any(key[1+ARITY[model-1]:]):
            raise ValueError(f"Invalid model or non-zero padding on line {number}")
        seen.add(key)
        result = evaluate(model, row[1:8])
        values = [Decimal(str(x)) for x in result]
        if len(values) != 3 or not all(v.is_finite() for v in values):
            raise ValueError(f"Invalid result on line {number}")
        # Round well below binary64 resolution. Suppress tiny cancellation
        # residues for analytical zeros in these particular fixtures.
        with localcontext() as ctx:
            ctx.prec = DIGITS.get(model, 30)
            yield row[:8] + [format(+v, "f") if abs(v) > Decimal("1e-42") else "0" for v in values]
    if {int(k[0]) for k in seen} != set(range(1, len(ARITY)+1)):
        raise ValueError("Missing or unexpected model ID")


def main():
    args = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    args.add_argument("--write", action="store_true", help="replace reference columns after review")
    refresh = args.parse_args().write
    with FILE.open(encoding="utf-8", newline="") as data:
        header, *rows = csv.reader(data)
    if header != HEADER:
        raise ValueError("Unexpected header")
    expected = list(reference_rows(rows))
    if refresh:
        with FILE.open("w", encoding="utf-8", newline="") as data:
            csv.writer(data, lineterminator="\n").writerows([HEADER, *expected])
    elif rows != expected:
        for number, (actual, wanted) in enumerate(zip(rows, expected), 2):
            if actual != wanted:
                raise SystemExit(f"Reference mismatch on line {number}, expected {wanted}")
    print(f"{len(expected)} reference cases across {len(ARITY)} calculations")


if __name__ == "__main__":
    main()
