"""Take a sample of letters and digits from NIST SD19 with HTTP range requests (the zip is 1 GB)."""
import urllib.request, struct, re, sys, zlib, io, collections, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
U = 'https://s3.amazonaws.com/nist-srd/SD19/by_class.zip'
def get(a, b):
    r = urllib.request.Request(U, headers={'Range': f'bytes={a}-{b}'})
    return urllib.request.urlopen(r, timeout=60).read()
N = 1031576378
tail = get(N - 200, N - 1)
i = tail.rfind(b'PK\6\6')
size, start = struct.unpack('<QQ', tail[i + 40:i + 56]) if i >= 0 else (163708568, 867867712)
step = size // 16 + 1
with ThreadPoolExecutor(8) as ex:
    cd = b''.join(ex.map(lambda k: get(start + k * step, min(start + size, start + (k + 1) * step) - 1), range(16)))
groups = collections.defaultdict(list)
p = 0
while cd[p:p + 4] == b'PK\1\2':
    csize, = struct.unpack('<I', cd[p + 20:p + 24]); a, b, c = struct.unpack('<HHH', cd[p + 28:p + 34])
    off, = struct.unpack('<I', cd[p + 42:p + 46]); name = cd[p + 46:p + 46 + a].decode()
    m = re.match(r'by_class/([0-9a-f]{2})/(hsf_\d|train_\w+)/.*\.png$', name)
    if m and m[2].startswith('hsf'): groups[(m[1], m[2])].append((off, csize, name))
    p += 46 + a + b + c
print(len(groups), sorted({k[1] for k in groups}), {k: len(v) for k, v in list(groups.items())[:4]}, flush=True)
def fetch(job):
    (cls, part), items = job
    n = 160 if int(cls, 16) >= 0x40 else {'hsf_6': 5500, 'hsf_7': 700, 'hsf_4': 700}.get(part, 0)
    items = sorted(items)[:n]
    if not items: return []
    a, b = items[0][0], items[-1][0] + items[-1][1] + 600
    if b - a > 12_000_000: b = a + 12_000_000
    raw = get(a, b); out = []
    for off, cs, name in items:
        q = off - a
        if q + 30 > len(raw): break
        meth, = struct.unpack('<H', raw[q + 8:q + 10]); x, y = struct.unpack('<HH', raw[q + 26:q + 30])
        d = raw[q + 30 + x + y:q + 30 + x + y + cs]
        if len(d) < cs: break
        if meth == 8: d = zlib.decompress(d, -15)
        im = Image.open(io.BytesIO(d)).convert('L')
        im = 255 - np.asarray(im.resize((64, 64), Image.BOX))
        out.append((im, chr(int(cls, 16)), int(part[4])))
    return out
with ThreadPoolExecutor(12) as ex: res = [r for l in ex.map(fetch, groups.items()) for r in l]
np.savez_compressed(sys.argv[1], x=np.stack([r[0] for r in res]).astype('u1'), c=np.array([r[1] for r in res]), part=np.array([r[2] for r in res]))
print(len(res), collections.Counter(r[2] for r in res))
