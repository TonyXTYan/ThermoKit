"""Check the pinned ThermoKit media and optionally copy it into site/media/."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

site = Path(__file__).resolve().parent
root = site.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check', action='store_true', help='verify without writing files')
args = parser.parse_args()
pin = (root / 'assets-only.lock').read_text().strip()
if not re.fullmatch('[0-9a-f]{40}', pin):
    raise SystemExit('Expected a full commit SHA in assets-only.lock')

movie = json.loads((site / 'intro/reference/approved-mp4.json').read_text())
expected = {
    'intro.mp4': movie['sha256'],
    'intro.jpg': '3ae13ffb4069fa3273e18570e2f2dd43f877419934dc38269e1bf58f1de9289e',
}
pending = {}
for name, digest in expected.items():
    try:
        data = subprocess.check_output(
            ['git', 'cat-file', 'blob', f'{pin}^{{commit}}:media/{name}'], cwd=root)
    except subprocess.CalledProcessError:
        raise SystemExit(f'Cannot read {name} at {pin}. Try git fetch origin assets-only.')
    if hashlib.sha256(data).hexdigest() != digest:
        raise SystemExit(f'{name} differs from the approved media')
    print(name, digest)
    if not args.check:
        target = site / 'media' / name
        if target.exists():
            if target.read_bytes() != data:
                raise SystemExit(f'Refusing to replace a different file at {target}')
        else:
            pending[target] = data
for target, data in pending.items():
    target.parent.mkdir(exist_ok=True)
    with target.open('xb') as stream:
        stream.write(data)
