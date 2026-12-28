"""Put the Swiss digits in one file: 64x64 with 0 = paper, the digit, and the number of the writer."""
import collections, io, os, subprocess, sys
import numpy as np
from PIL import Image
E = sys.argv[1]
env = dict(os.environ, GIT_NO_LAZY_FETCH='1')
rows = [l.rstrip('\n').split('\t') for l in open(E + '/numlist')]
rows = [(r[0].split()[2], r[1]) for r in rows if r[1].lower().endswith('.png')]
p = subprocess.run(['git', '-C', E + '/num', 'cat-file', '--batch'], input='\n'.join(r[0] for r in rows).encode(), capture_output=True, env=env).stdout
X, y, w, pos, sizes = [], [], [], 0, collections.Counter()
for oid, path in rows:
    e = p.index(b'\n', pos); n = int(p[pos:e].split()[2]); d = p[e + 1:e + 1 + n]; pos = e + 2 + n
    parts = path.split('/')
    if len(parts) != 3 or not parts[1].isdigit(): continue
    im = Image.open(io.BytesIO(d))
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im); im = bg
    im = im.convert('L'); sizes[im.size] += 1
    a = 255 - np.asarray(im.resize((64, 64), Image.BILINEAR if im.size[0] < 64 else Image.BOX))
    X.append(a); y.append(int(parts[1])); w.append(int(parts[0][:4]))
print('swiss', len(X), sizes.most_common(4), sorted(collections.Counter(w).items()), collections.Counter(y))
np.savez_compressed(E + '/swiss.npz', x=np.stack(X), y=np.array(y), w=np.array(w))
