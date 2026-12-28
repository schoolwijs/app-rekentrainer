"""Train the digit reader and write digit-model.js.

Usage: python train.py <data dir from fetch.py> <minutes> [out.js]
"""
import base64, json, os, re, sys, time
os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '2')
import numpy as np, tensorflow as tf
import data
K = tf.keras; L = K.layers

# (kind, filters, stride). A 'dw' layer filters each channel by itself.
LAYERS = [('conv', 8, 1), ('conv', 24, 2), ('dw', 0, 1), ('point', 32, 1), ('dw', 0, 2), ('point', 64, 1), ('dw', 0, 1), ('point', 72, 1), ('pool', 0, 2), ('dense', 64, 0), ('dense', 11, 0)]
# Share of each source in a batch.
MIX = dict(nist=.21, swiss=.30, pen=.06, synth=.17, letters=.06, doodles=.05, odd=.05, made=.10)

def build():
    x = i = L.Input((28, 28, 1))
    for n, (kind, f, s) in enumerate(LAYERS):
        if kind == 'pool': x = L.Flatten()(L.MaxPool2D(2, padding='same')(x)); continue
        if kind == 'conv': x = L.Conv2D(f, 3, s, 'same', use_bias=False, name=f'w{n}')(x)
        if kind == 'dw': x = L.DepthwiseConv2D(3, s, 'same', use_bias=False, name=f'w{n}')(x)
        if kind == 'point': x = L.Conv2D(f, 1, use_bias=False, name=f'w{n}')(x)
        if kind == 'dense':
            if n == len(LAYERS) - 1: x = L.Dense(f, name=f'w{n}')(L.Dropout(.3)(x)); break
            x = L.Dense(f, use_bias=False, name=f'w{n}')(L.Dropout(.2)(x))
        x = L.ReLU()(L.BatchNormalization(name=f'b{n}', momentum=.98)(x))
    return K.Model(i, x)

def export(model):
    """Fold the batch norms into the weights. Weights become int8 with one scale per output channel."""
    spec = []
    for n, (kind, f, s) in enumerate(LAYERS):
        if kind == 'pool': spec.append(dict(kind='pool')); continue
        W = model.get_layer(f'w{n}').get_weights(); w = W[0]
        if n == len(LAYERS) - 1: b = W[1]; g = np.ones(len(b))
        else:
            ga, be, mu, va = model.get_layer(f'b{n}').get_weights()
            g = ga / np.sqrt(va + 1e-3); b = be - mu * g
        w = np.moveaxis(w, 2, 0)[..., 0] if kind == 'dw' else np.moveaxis(w, -1, 0)  # output channel first
        w = w * g.reshape((-1,) + (1,) * (w.ndim - 1)); w = w.reshape(len(w), -1)
        sc = np.abs(w).max(1) / 127 + 1e-12
        q = np.round(w / sc[:, None]).astype(np.int8)
        spec.append(dict(kind=kind, out=len(q), stride=s, per=q.shape[1], scale=sc.astype(np.float32), bias=b.astype(np.float32), q=q))
    return spec

def load(path):
    """Read the layers back from a digit-model.js."""
    s = open(path).read(); shape = json.loads(re.search(r'LAYERS = (.*);', s)[1]); raw = base64.b64decode(re.search(r"WEIGHTS = '(.*)'", s)[1])
    at = 0; spec = []
    for l in shape:
        spec.append(dict(kind=l[0]))
        if l[0] == 'pool': continue
        n = l[1]; spec[-1].update(out=n, stride=l[2], per=l[3], scale=np.frombuffer(raw, '<f4', n, at), bias=np.frombuffer(raw, '<f4', n, at + 4 * n)); at += 8 * n
    for l in spec:
        if l['kind'] != 'pool': n = l['out'] * l['per']; l['q'] = np.frombuffer(raw, np.int8, n, at).reshape(l['out'], -1); at += n
    assert at == len(raw); return spec

def forward(spec, x):
    """The int8 network in numpy. The JavaScript does the same sums."""
    x = np.asarray(x, np.float32).reshape(-1, 28, 28, 1)
    for n, l in enumerate(spec):
        if l['kind'] == 'pool':
            x = tf.nn.max_pool2d(x, 2, 2, 'SAME').numpy().reshape(len(x), -1); continue
        w = l['q'].astype(np.float32) * l['scale'][:, None]
        if l['kind'] == 'dense': x = x @ w.T + l['bias']
        elif l['kind'] == 'dw': x = tf.nn.depthwise_conv2d(x, w.T.reshape(3, 3, -1, 1), [1, l['stride'], l['stride'], 1], 'SAME').numpy() + l['bias']
        else:
            k = 1 if l['kind'] == 'point' else 3
            x = tf.nn.conv2d(x, np.moveaxis(w.reshape(l['out'], k, k, -1), 0, -1), l['stride'], 'SAME').numpy() + l['bias']
        if n < len(spec) - 1: x = np.maximum(x, 0)
    return x

def softmax(z):
    e = np.exp(z - z.max(1, keepdims=True)); return e / e.sum(1, keepdims=True)

def fixed_set(X, y, seed, kind=0, hard=.7, n=None):
    """Photo-like scenes of a held-out set. hard=0 leaves out the shear, dirt and borders."""
    r = np.random.default_rng(seed); i = r.permutation(len(X))[:n]
    o, ok = data.scenes(X, i, r.permutation(i), np.full(len(i), kind), hard, r.integers(0, 2 ** 31, len(i)))
    return o, y[i] if kind == 0 else np.full(len(i), 10), ok

def eval_sets(S, seed):
    out = {}
    for k in S:
        if k in ('letters', 'doodles', 'odd'): out[k] = fixed_set(*S[k], seed, n=3000)
        else: out[k] = fixed_set(*S[k], seed, hard=0.); out[k + '_photo'] = fixed_set(*S[k], seed + 1)
    for kind, name in ((1, 'two_digits'), (2, 'crossed_out'), (3, 'overwritten'), (4, 'cut_off')):
        out[name] = fixed_set(*S['swiss'], seed + 2 + kind, kind, n=3000)
    return out

CALIBRATE = dict(swiss_photo=3000, nist_photo=3000, synth_photo=1000, letters=150, doodles=150, two_digits=200, crossed_out=200)

def temperature(spec, sets):
    """The divisor of the scores that makes the probabilities honest on photo-like validation scenes."""
    z, y = [], []
    for k, n in CALIBRATE.items():
        o, lab, ok = sets[k]; q = np.flatnonzero(ok)[:n]; z.append(forward(spec, o[q])); y.append(lab[q])
    z = np.concatenate(z); y = np.concatenate(y); T = np.exp(np.linspace(np.log(.3), np.log(5), 200))
    loss = [-np.log(softmax(z / t)[np.arange(len(y)), y] + 1e-12).mean() for t in T]
    return float(T[int(np.argmin(loss))])

def calibration(p, y, ok):
    """Expected calibration error in 15 bins, and per band of confidence how often the digit was right."""
    q = ok > 0; p = p[q]; y = y[q]; c = p.max(1); hit = p.argmax(1) == y; b = np.minimum((c * 15).astype(int), 14)
    ece = sum(abs(hit[b == i].mean() - c[b == i].mean()) * (b == i).mean() for i in range(15) if (b == i).any())
    band = {f'{lo}-{hi}': dict(share=round(float(m.mean()), 4), confidence=round(float(c[m].mean()), 4), right=round(float(hit[m].mean()), 4))
            for lo, hi in ((0, .5), (.5, .8), (.8, .95), (.95, .99), (.99, .999), (.999, 1)) if (m := (c > lo) & (c <= hi)).any()}
    return dict(ece=round(float(ece), 4), bands=band)

def pack(spec):
    q = [l for l in spec if 'q' in l]
    return b''.join(l['scale'].astype('<f4').tobytes() + l['bias'].astype('<f4').tobytes() for l in q) + b''.join(l['q'].tobytes() for l in q)

def choose_threshold(spec, sets):
    """Lowest confidence at which, on validation data only, few digits are wrong and few non-digits pass."""
    P = {k: softmax(forward(spec, o)) for k, (o, y, ok) in sets.items()}
    for t in np.r_[np.arange(.5, .99, .01), np.arange(.99, .9999, .0005)]:
        bad = [];
        for k, p in P.items():
            y = sets[k][1]; ok = sets[k][2] > 0; sure = (p.argmax(1) < 10) & (p.max(1) >= t) & ok
            wrong = (sure & (p.argmax(1) != y)).sum()
            if k in ('swiss', 'swiss_photo', 'nist', 'nist_photo'): bad.append(wrong / max(1, sure.sum()) <= .0015)
            if k in ('letters', 'doodles', 'two_digits', 'crossed_out'): bad.append(wrong / len(y) <= .02)
        if all(bad): break
    return float(round(t, 4))

def score(p, y, ok, t):
    d = p.argmax(1); ok = ok > 0; sure = (d < 10) & (p.max(1) >= t) & ok
    if (y == 10).all(): return dict(n=len(y), rejected=round(float(1 - sure.mean()), 4))
    return dict(n=len(y), accuracy=round(float(((p[:, :10].argmax(1) == y) & ok).mean()), 4), sure=round(float(sure.mean()), 4),
                wrong_among_sure=round(float((d != y)[sure].mean()), 5), wrong_count=int((d != y)[sure].sum()))

def write_js(spec, blob, t, path):
    here = os.path.dirname(os.path.abspath(__file__))
    shape = [[l['kind']] + ([l['out'], l['stride'], l['per']] if 'q' in l else []) for l in spec]
    s = open(here + '/template.js').read()
    s = s.replace('/*LAYERS*/', json.dumps(shape)).replace('/*SURE_FROM*/', repr(t)).replace('/*WEIGHTS*/', base64.b64encode(blob).decode())
    open(path, 'w').write(s)

if __name__ == '__main__':
    ext, minutes = sys.argv[1], float(sys.argv[2]); out = sys.argv[3] if len(sys.argv) > 3 else 'digit-model.js'
    K.utils.set_random_seed(7); rng = np.random.default_rng(7)
    cache = ext + '/sources.npy'
    if not os.path.exists(cache): np.save(cache, data.sources(ext), allow_pickle=True)
    src = np.load(cache, allow_pickle=True).item()
    G = {k: v[0] for k, v in src['train'].items()}; names = list(G)
    allX = np.concatenate([G[k] for k in names]); ally = np.concatenate([src['train'][k][1] for k in names])
    at = dict(zip(names, np.cumsum([0] + [len(G[k]) for k in names]))); ndig = sum(len(G[k]) for k in names if k not in ('letters', 'doodles', 'odd'))
    B = 256; model = build(); print('params', model.count_params())
    STEPS = int(os.environ.get('STEPS', '0')) or int(minutes * 60 / .11)
    lr = K.optimizers.schedules.CosineDecay(1e-4, STEPS, alpha=.01, warmup_target=3e-3, warmup_steps=200)
    opt = K.optimizers.AdamW(lr, weight_decay=1e-4)
    @tf.function
    def step(x, y):
        with tf.GradientTape() as tape:
            loss = tf.reduce_mean(tf.nn.sparse_softmax_cross_entropy_with_logits(y, model(x, training=True)))
        opt.apply_gradients(zip(tape.gradient(loss, model.trainable_variables), model.trainable_variables)); return loss
    def batches(n):
        c = {k: int(v * n) for k, v in MIX.items()}
        i = np.concatenate([at[k] + rng.integers(0, len(G[k]), c[k]) for k in c if k != 'made'])
        r = rng.random(c['made']); j = np.where(r < .6, at['swiss'] + rng.integers(0, len(G['swiss']), c['made']), rng.integers(0, at['pen'], c['made']))
        idx = np.r_[i, j]; kind = np.r_[np.zeros(len(i), int), rng.choice([1, 2, 3, 4], c['made'], p=[.3, .35, .15, .2])]
        two = np.where(rng.random(len(idx)) < .6, at['swiss'] + rng.integers(0, len(G['swiss']), len(idx)), rng.integers(0, at['pen'], len(idx)))
        kind[(kind == 4) & (ally[idx] == 1)] = 2  # half a 1 is still a 1
        kind[(kind == 3) & (ally[idx] == ally[two])] = 2
        x, ok = data.scenes(allX, idx, two, kind, 1., rng.integers(0, 2 ** 31, len(idx)))
        y = np.where(kind > 0, 10, ally[idx]); q = np.flatnonzero(ok); rng.shuffle(q); return x[q, ..., None], y[q]
    t0 = time.time(); done = 0; run = 0.
    while done < STEPS:
        x, y = batches(B * 20)
        again = rng.permutation(len(x)); x = np.concatenate([x, x[again]]); y = np.concatenate([y, y[again]])  # making scenes is slow
        for a in range(0, len(x) - B + 1, B):
            run = .98 * run + .02 * float(step(tf.constant(x[a:a + B]), tf.constant(y[a:a + B]))); done += 1
            if done >= STEPS: break
        if done % 390 < 39: print(done, STEPS, round(run, 4), round(time.time() - t0), flush=True)
    model.save(out + '.keras')
    spec = export(model); val = eval_sets(src['val'], 100)
    T = temperature(spec, val); spec[-1]['scale'] /= np.float32(T); spec[-1]['bias'] /= np.float32(T)
    t = choose_threshold(spec, val)
    write_js(spec, pack(spec), t, out)
    res = {'threshold': t, 'temperature': T}
    for name, sets in (('val', val), ('test', eval_sets(src['test'], 200))):
        res[name] = {k: score(softmax(forward(spec, o)), y, ok, t) for k, (o, y, ok) in sets.items()}
        for k, v in res[name].items(): print(name, k, v)
        res[name + '_calibration'] = {k: calibration(softmax(forward(spec, o)), y, ok) for k, (o, y, ok) in sets.items() if k.endswith('_photo')}
        for k, v in res[name + '_calibration'].items(): print(name, k, v)
    json.dump(res, open(out + '.json', 'w'), indent=1)
