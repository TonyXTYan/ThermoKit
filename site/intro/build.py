"""Produce the standalone interactive edition without changing the approved deck."""
from pathlib import Path
import argparse
import hashlib
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--native', action='store_true', help='use the freshly compiled TeXCast deck')
parser.add_argument('--check', action='store_true', help='check the saved HTML without writing')
args = parser.parse_args()
base=Path(__file__).resolve().parent
read=lambda p:(base/p).read_text()
if args.native:
    host=read('intro/build/intro.html')
    if read('intro/scene.js') not in host:
        raise SystemExit('Recompile the TeXCast deck after changing scene.js')
else:
    host=read('approved.html')
    if hashlib.sha256(host.encode()).hexdigest()!='52cacb3e6b7fee83ee1a42f17595440c70f6e9dbdafcd50ee130153179a3f4fb':
        raise SystemExit('Unexpected approved.html digest')
assert read('intro/backend.js') in host and read('intro/letters.js') in host
# The same TeXCast renderer, frame size, slide and timeline with the new
# component definition plus a small player using the public control API.
marker="</script><script>/* TeXCast player."
idx=host.index(marker)
start=host.rindex('<script>',0,idx)+len('<script>')
assert "component('thermo-take'" in host[start:idx]
host=host[:start]+read('intro/scene.js')+host[idx:]
host=host.replace('TeXCast deck</title>','ThermoKit · Entropy Works</title>',1)
host=host.replace('</head>','<style>'+read('panel.css')+'</style></head>',1)
host=host.replace('</body>',read('panel.html')+'<script>'+read('study.js')+'</script><script>'+read('player.js')+'</script></body>',1)
assert host.count('id="panel"')==1 and host.count("component('thermo-take'")==1
assert not re.search(r'<script[^>]+src=',host)
out=base/'ThermoKit-Flow.html'
if args.check:
    if out.read_bytes() != host.encode():
        raise SystemExit(f'{out.name} differs from this build')
else:
    out.write_bytes(host.encode())
print(out.name,out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
