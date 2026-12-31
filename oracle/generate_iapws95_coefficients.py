"""Reproduce language constants from attributed decimal coefficient table."""
from pathlib import Path
from collections import defaultdict
p=Path(__file__).resolve().parent
groups=defaultdict(list)
for line in (p/'iapws95-coefficients.txt').read_text().splitlines():
    if not line or line.startswith('#'):continue
    name,*row=line.split();groups[name].append(row)
assert [len(groups[k]) for k in 'IPGN']==[8,51,3,2]
comment='IAPWS R6-95(2018), Tables 1 and 2. International Association for the Properties of Water and Steam. https://iapws.org/public/documents/k3PSK/IAPWS95-2018.pdf'
def rustnum(s): 
    if s.startswith('-.'):s='-0'+s[1:]
    elif s.startswith('.'):s='0'+s
    return s+'.' if '.' not in s and 'e' not in s else s
js='// Generated: '+comment+'\n'
rs='//! Generated: '+comment+'\n'
for k,rows in groups.items():
    js+='export const '+k+'=[\n'+''.join(' ['+','.join(r)+'],\n' for r in rows)+'];\n'
    rs+='pub const '+k+f':[[f64;{len(rows[0])}];{len(rows)}]=[\n'+''.join(' ['+','.join(map(rustnum,r))+'],\n' for r in rows)+'];\n'
targets={p.parent/'js/iapws95-coefficients.js':js,p.parent/'rust/src/iapws95_coefficients.rs':rs}
if __name__=='__main__':
    import sys
    for path,data in targets.items():
        if '--write' in sys.argv:path.write_text(data)
        else:assert path.read_text()==data
    print('Verified 8 ideal and 56 residual IAPWS coefficient rows')
