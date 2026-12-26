import re, glob, collections, os

base = os.path.join(os.path.dirname(__file__), '..', 'apple-sources', 'css')
files = [f for f in glob.glob(os.path.join(base, '*.css')) if os.path.basename(f) != 'MANIFEST.txt']

counter = lambda: collections.Counter()

def top(c, n=12):
    return ', '.join(f'{k} ({v})' for k, v in c.most_common(n))

for path in sorted(files):
    css = open(path, encoding='utf-8', errors='replace').read()
    name = os.path.basename(path)
    hexes = counter()
    fg = counter()
    ff = counter()
    lh = counter()
    ls = counter()
    mw = counter()
    br = counter()
    tr = counter()
    bg = counter()
    for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b', css):
        hexes[m.group(0).lower()] += 1
    for m in re.finditer(r'font-family\s*:\s*([^;}]+)', css):
        ff[re.sub(r'\s+', ' ', m.group(1).strip())[:90]] += 1
    for m in re.finditer(r'font-size\s*:\s*([^;}]+)', css):
        fg[re.sub(r'\s+', ' ', m.group(1).strip())[:40]] += 1
    for m in re.finditer(r'line-height\s*:\s*([^;}]+)', css):
        lh[re.sub(r'\s+', ' ', m.group(1).strip())[:40]] += 1
    for m in re.finditer(r'letter-spacing\s*:\s*([^;}]+)', css):
        ls[re.sub(r'\s+', ' ', m.group(1).strip())[:40]] += 1
    for m in re.finditer(r'max-width\s*:\s*([^;}]+)', css):
        mw[re.sub(r'\s+', ' ', m.group(1).strip())[:40]] += 1
    for m in re.finditer(r'border-radius\s*:\s*([^;}]+)', css):
        br[re.sub(r'\s+', ' ', m.group(1).strip())[:40]] += 1
    for m in re.finditer(r'transition(?:-duration|-timing-function)?\s*:\s*([^;}]+)', css):
        tr[re.sub(r'\s+', ' ', m.group(1).strip())[:100]] += 1
    for m in re.finditer(r'background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))', css):
        bg[m.group(1).lower()] += 1
    print('=' * 100)
    print(name, f'({len(css)} bytes)')
    print('  hex colors:', top(hexes, 14))
    print('  backgrounds:', top(bg, 10))
    print('  font-family:', top(ff, 5))
    print('  font-size:', top(fg, 14))
    print('  line-height:', top(lh, 8))
    print('  letter-spacing:', top(ls, 8))
    print('  max-width:', top(mw, 10))
    print('  border-radius:', top(br, 8))
    print('  transitions:', top(tr, 10))
