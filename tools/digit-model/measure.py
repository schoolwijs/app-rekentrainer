"""Compare Python with JavaScript, measure the speed, and write results.json.

Usage: python measure.py <data dir> <digit-model.js> <results.json>. Needs node. Playwright is optional.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
import data, train
from normalize import normalize

ext, js, target = sys.argv[1:4]
here = os.path.dirname(os.path.abspath(__file__)); js = os.path.abspath(js)
src = np.load(ext + '/sources.npy', allow_pickle=True).item()['test']
r = np.random.default_rng(5); boxes = []
for n in range(400):
    X, _ = src[['swiss', 'mnist', 'synth', 'odd'][n % 4]]; i, j = r.integers(0, len(X), 2)
    boxes.append(data.scene(X[i], X[j], n // 4 % 5, 1., int(r.integers(2 ** 31))))
boxes.append(np.zeros((50, 50), np.float32))
wide = np.zeros((90, 70), np.float32); wide[20:75, 30:34] = 1; boxes.append(wide)
with tempfile.TemporaryDirectory() as tmp:
    np.concatenate([b.ravel() for b in boxes]).astype('<f4').tofile(tmp + '/ink.bin')
    json.dump([[b.shape[1], b.shape[0]] for b in boxes], open(tmp + '/sizes.json', 'w'))
    subprocess.run(['node', here + '/measure.cjs', js, tmp], check=True)
    got = json.load(open(tmp + '/out.json'))
spec = train.load(js); empty = 0; worst_x = worst_p = 0.; same = 0; total = 0
for b, g in zip(boxes, got['reads']):
    ok, x = normalize(b.ravel(), b.shape[1], b.shape[0])
    if not ok or g is None: empty += ok == (g is not None); continue
    p = train.softmax(train.forward(spec, x[None]))[0]; total += 1
    worst_x = max(worst_x, float(np.abs(x.ravel() - g['x']).max())); worst_p = max(worst_p, float(np.abs(p - g['probs']).max())); same += int(p.argmax() == np.argmax(g['probs']))
res = json.load(open(js + '.json'))
res['parity'] = dict(boxes=len(boxes), same_empty=empty, same_best=f'{same}/{total}', largest_pixel_difference=worst_x, largest_probability_difference=worst_p)
res['ms_per_digit'] = got['speed']
res['multiply_adds'] = got['macs']; res['file_bytes'] = os.path.getsize(js)
print(json.dumps({k: res[k] for k in ('parity', 'ms_per_digit', 'multiply_adds', 'file_bytes')}, indent=1))
json.dump(res, open(target, 'w'), indent=1)
