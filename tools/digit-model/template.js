// Reads one handwritten digit. Made by train.py: change that file or template.js, not digit-model.js.
(function () {
  'use strict';

  const LAYERS = /*LAYERS*/;
  const SURE_FROM = /*SURE_FROM*/;
  const WEIGHTS = '/*WEIGHTS*/';
  const SIDE = 28;
  const OTHER = 10;

  const layers = unpack();

  function unpack() {
    const text = atob(WEIGHTS);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    const view = new DataView(bytes.buffer);
    let at = 0;
    const floats = (n) => {
      const list = new Float32Array(n);
      for (let i = 0; i < n; i++, at += 4) list[i] = view.getFloat32(at, true);
      return list;
    };
    const list = LAYERS.map(([kind, out, stride, per]) =>
      kind === 'pool' ? { kind } : { kind, out, stride, per, scale: floats(out), bias: floats(out) });
    for (const layer of list) {
      if (layer.kind === 'pool') continue;
      layer.weights = new Float32Array(layer.out * layer.per);
      for (let o = 0; o < layer.out; o++) {
        for (let i = 0; i < layer.per; i++) layer.weights[o * layer.per + i] = view.getInt8(at++) * layer.scale[o];
      }
    }
    return list;
  }

  /** The darkest 2x2 block. One dark pixel of noise does not count as ink. */
  function darkest(ink, w, h) {
    let most = 0;
    for (let y = 0; y < h - 1; y++) {
      for (let x = 0; x < w - 1; x++) {
        const i = y * w + x;
        most = Math.max(most, (ink[i] + ink[i + 1] + ink[i + w] + ink[i + w + 1]) / 4);
      }
    }
    return most;
  }

  function forNeighbours(i, w, h, visit) {
    const x = i % w;
    const y = (i - x) / w;
    for (let yy = Math.max(0, y - 1); yy < Math.min(h, y + 2); yy++) {
      for (let xx = Math.max(0, x - 1); xx < Math.min(w, x + 2); xx++) visit(yy * w + xx);
    }
  }

  function grow(box, x, y) {
    box.x0 = Math.min(box.x0, x);
    box.x1 = Math.max(box.x1, x);
    box.y0 = Math.min(box.y0, y);
    box.y1 = Math.max(box.y1, y);
  }

  const emptyBounds = (w, h) => ({ x0: w, x1: -1, y0: h, y1: -1 });

  /** Finds the connected blobs of ink. */
  function findBlobs(ink, w, h, cut) {
    const owner = new Int32Array(w * h);
    const blobs = [];
    for (let start = 0; start < owner.length; start++) {
      if (owner[start] !== 0 || ink[start] < cut) continue;
      const blob = { area: 0, ...emptyBounds(w, h) };
      blobs.push(blob);
      const id = blobs.length;
      const todo = [start];
      owner[start] = id;
      while (todo.length > 0) {
        const i = todo.pop();
        blob.area++;
        grow(blob, i % w, Math.floor(i / w));
        forNeighbours(i, w, h, (j) => {
          if (owner[j] !== 0 || ink[j] < cut) return;
          owner[j] = id;
          todo.push(j);
        });
      }
    }
    return { owner, blobs };
  }

  /** Copies the square around the ink to 28x28. The longest side of the ink becomes 20. */
  function shrink(ink, keep, w, h, box) {
    const step = Math.max(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1) / 20;
    const left = (box.x0 + box.x1 + 1) / 2 - (SIDE / 2) * step;
    const upper = (box.y0 + box.y1 + 1) / 2 - (SIDE / 2) * step;
    const out = new Float32Array(SIDE * SIDE);
    let peak = 0;
    for (let r = 0; r < SIDE; r++) {
      const ya = Math.max(0, upper + r * step);
      const yb = Math.min(h, upper + (r + 1) * step);
      for (let c = 0; c < SIDE; c++) {
        const xa = Math.max(0, left + c * step);
        const xb = Math.min(w, left + (c + 1) * step);
        let total = 0;
        if (xb > xa) {
          for (let y = Math.floor(ya); y < yb; y++) {
            const high = Math.min(yb, y + 1) - Math.max(ya, y);
            for (let x = Math.floor(xa); x < xb; x++) {
              const i = y * w + x;
              if (keep[i]) total += ink[i] * high * (Math.min(xb, x + 1) - Math.max(xa, x));
            }
          }
        }
        out[r * SIDE + c] = total / (step * step);
        peak = Math.max(peak, out[r * SIDE + c]);
      }
    }
    if (peak <= 0) return null;
    return out.map((v) => Math.min(1, v / (0.9 * peak)));
  }

  /** Returns 28x28 ink values for `read`, or null for an empty box. Lines at the edge and specks do not count. */
  function normalize(ink, w, h) {
    const most = darkest(ink, w, h);
    if (most < 0.12) return null;
    const { owner, blobs } = findBlobs(ink, w, h, 0.4 * most);
    const edgeX = 0.07 * w;
    const edgeY = 0.07 * h;
    const inside = blobs.map((b) => !(b.x1 < edgeX || b.y1 < edgeY || b.x0 >= w - edgeX || b.y0 >= h - edgeY));
    const biggest = blobs.reduce((most, b, k) => (inside[k] ? Math.max(most, b.area) : most), 0);
    if (biggest < 0.003 * w * h) return null;

    const wanted = blobs.map((b, k) => inside[k] && b.area >= 0.05 * biggest);
    const box = emptyBounds(w, h);
    blobs.forEach((b, k) => {
      if (!wanted[k]) return;
      grow(box, b.x0, b.y0);
      grow(box, b.x1, b.y1);
    });
    const keep = new Uint8Array(w * h);
    for (let i = 0; i < owner.length; i++) {
      if (owner[i] !== 0 && wanted[owner[i] - 1]) forNeighbours(i, w, h, (j) => { keep[j] = 1; });
    }
    return shrink(ink, keep, w, h, box);
  }

  /** How many cells to add before the first one, as TensorFlow does for padding 'same'. */
  const padBefore = (side, stride, size) => Math.floor(Math.max(0, (Math.ceil(side / stride) - 1) * stride + size - side) / 2);

  /** A map is a list of side*side*depth values, with the channels of one cell next to each other. */
  function convolve(map, layer) {
    const { out, stride, per, weights, bias } = layer;
    const eachChannel = layer.kind === 'dw';
    const size = layer.kind === 'point' ? 1 : 3;
    const { side, depth, values } = map;
    const reach = eachChannel ? 1 : depth;
    const pad = padBefore(side, stride, size);
    const next = Math.ceil(side / stride);
    const result = new Float32Array(next * next * out);
    for (let r = 0; r < next; r++) {
      for (let c = 0; c < next; c++) {
        for (let o = 0; o < out; o++) {
          let sum = bias[o];
          for (let ky = 0; ky < size; ky++) {
            const y = r * stride + ky - pad;
            if (y < 0 || y >= side) continue;
            for (let kx = 0; kx < size; kx++) {
              const x = c * stride + kx - pad;
              if (x < 0 || x >= side) continue;
              const from = (y * side + x) * depth + (eachChannel ? o : 0);
              const w = o * per + (ky * size + kx) * reach;
              for (let d = 0; d < reach; d++) sum += values[from + d] * weights[w + d];
            }
          }
          if (sum > 0) result[(r * next + c) * out + o] = sum;
        }
      }
    }
    return { side: next, depth: out, values: result };
  }

  function pool({ side, depth, values }) {
    const next = Math.ceil(side / 2);
    const result = new Float32Array(next * next * depth);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        for (let d = 0; d < depth; d++) {
          const to = ((y >> 1) * next + (x >> 1)) * depth + d;
          result[to] = Math.max(result[to], values[(y * side + x) * depth + d]);
        }
      }
    }
    return { side: next, depth, values: result };
  }

  function connect({ values }, { out, per, weights, bias }, isLast) {
    const result = new Float32Array(out);
    for (let o = 0; o < out; o++) {
      let sum = bias[o];
      for (let i = 0; i < per; i++) sum += values[i] * weights[o * per + i];
      result[o] = isLast ? sum : Math.max(0, sum);
    }
    return { side: 1, depth: out, values: result };
  }

  function softmax(scores) {
    const top = Math.max(...scores);
    const powers = Array.from(scores, (s) => Math.exp(s - top));
    const total = powers.reduce((a, b) => a + b, 0);
    return powers.map((p) => p / total);
  }

  /** `probs` has 11 values: the digits 0 to 9, and then "this is no digit". `digit` is the best guess, also when not sure. */
  function read(input) {
    if (!input) return { digit: null, confidence: 0, probs: new Array(OTHER + 1).fill(0), sure: false };
    let map = { side: SIDE, depth: 1, values: input };
    layers.forEach((layer, n) => {
      if (layer.kind === 'pool') map = pool(map);
      else if (layer.kind === 'dense') map = connect(map, layer, n === layers.length - 1);
      else map = convolve(map, layer);
    });
    const probs = softmax(map.values);
    const best = probs.indexOf(Math.max(...probs));
    if (best === OTHER) return { digit: null, confidence: probs[OTHER], probs, sure: false };
    return { digit: best, confidence: probs[best], probs, sure: probs[best] >= SURE_FROM };
  }

  globalThis.SwDigitModel = { version: '1', normalize, read };
})();
