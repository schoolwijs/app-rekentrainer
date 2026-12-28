// Reads a photo of a sheet (verbeterblad): finds the page, reads the code, and reads the digit in each box. No DOM, no network.
(() => {
  const Sheet = globalThis.CheckSheet;
  const SMALL = 1000; // the long side of the photo while it looks for the corner marks
  const WINDOW = 30; // half of the area around a pixel that decides if it is dark, so a shadow does no harm
  const DARK = 0.7;
  const MAX_MARKS = 14;
  const CROP = 6; // pixels per mm in a crop
  const SEARCH = 2.4; // mm: paper that is not flat moves a box about this much
  const EDGE = 0.65; // mm: what is left out along the line of a box
  const FAINT = 0.13; // contrast below this is an empty box
  const BESIDE = 20; // mm: what the app looks at to the right of the boxes, up to the next column or the margin
  const INK_BESIDE = 0.3; // the contrast of ink there
  const SIDE = [3, 7]; // pixels from the line of a box, where the model leaves out what is there
  const DARK_SIDE = 0.25; // a line of the sheet stays below this contrast there, and a digit does not
  const UNEVEN_SIDE = 0.1; // a line is as dark along the whole side of a box, and a digit is shorter
  const RIGHT_FROM = 0.6; // the chance that the digits are the right answer
  const WRONG_FROM = 0.95; // the chance that the digits are the number that the app read

  /** @returns {{ data: Float32Array, w: number, h: number }} the brightness, 0 to 255 */
  function toGray({ data, width: w, height: h }) {
    const out = new Float32Array(w * h);
    for (let i = 0, p = 0; i < out.length; i++, p += 4) out[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    return { data: out, w, h };
  }

  function shrink(img, long) {
    const scale = Math.min(1, long / Math.max(img.w, img.h));
    const w = Math.round(img.w * scale), h = Math.round(img.h * scale);
    const sum = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 0; y < img.h; y++) {
      const row = Math.min(h - 1, Math.floor(y * scale)) * w;
      for (let x = 0; x < img.w; x++) {
        const to = row + Math.min(w - 1, Math.floor(x * scale));
        sum[to] += img.data[y * img.w + x];
        n[to]++;
      }
    }
    for (let i = 0; i < sum.length; i++) sum[i] /= n[i] || 1;
    return { data: sum, w, h, scale };
  }

  function darkPixels({ data, w, h }) {
    const total = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        row += data[y * w + x];
        total[(y + 1) * (w + 1) + x + 1] = total[y * (w + 1) + x + 1] + row;
      }
    }
    const dark = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - WINDOW), y1 = Math.min(h, y + WINDOW + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - WINDOW), x1 = Math.min(w, x + WINDOW + 1);
        const around = total[y1 * (w + 1) + x1] - total[y0 * (w + 1) + x1] - total[y1 * (w + 1) + x0] + total[y0 * (w + 1) + x0];
        if (data[y * w + x] * (y1 - y0) * (x1 - x0) < around * DARK) dark[y * w + x] = 1;
      }
    }
    return dark;
  }

  /** The dark spots that can be a corner mark: solid, and about as wide as high. */
  function findMarks(small) {
    const { w, h } = small, dark = darkPixels(small), marks = [], stack = new Int32Array(w * h);
    for (let start = 0; start < dark.length; start++) {
      if (dark[start] !== 1) continue;
      let top = 0, n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      stack[top++] = start; dark[start] = 2;
      while (top) {
        const p = stack[--top], x = p % w, y = (p - x) / w;
        n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        if (x > 0 && dark[p - 1] === 1) { dark[p - 1] = 2; stack[top++] = p - 1; }
        if (x < w - 1 && dark[p + 1] === 1) { dark[p + 1] = 2; stack[top++] = p + 1; }
        if (y > 0 && dark[p - w] === 1) { dark[p - w] = 2; stack[top++] = p - w; }
        if (y < h - 1 && dark[p + w] === 1) { dark[p + w] = 2; stack[top++] = p + w; }
      }
      if (n < 40 || n > 3000) continue;
      const cx = sx / n, cy = sy / n, a = sxx / n - cx * cx + 1 / 12, d = syy / n - cy * cy + 1 / 12, b = sxy / n - cx * cy;
      const det = a * d - b * b, mean = (a + d) / 2, spread = Math.sqrt(Math.max(0, mean * mean - det));
      const solid = n / (12 * Math.sqrt(det)), long = Math.sqrt((mean + spread) / Math.max(1e-6, mean - spread));
      if (solid > 0.88 && solid < 1.12 && long < 2) marks.push({ x: cx, y: cy, area: n });
    }
    return marks.sort((p, q) => q.area - p.area).slice(0, MAX_MARKS);
  }

  /** The projection that maps the four points `from` (mm) on `to` (pixels). */
  function projection(from, to) {
    const m = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = from[i], [u, v] = to[i];
      m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let c = 0; c < 8; c++) {
      let best = c;
      for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
      if (Math.abs(m[best][c]) < 1e-12) return null;
      [m[c], m[best]] = [m[best], m[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue;
        const f = m[r][c] / m[c][c];
        for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k];
      }
    }
    const p = m.map((row, i) => row[8] / row[i]);
    return (x, y) => {
      const s = p[6] * x + p[7] * y + 1;
      return [(p[0] * x + p[1] * y + p[2]) / s, (p[3] * x + p[4] * y + p[5]) / s];
    };
  }

  function sample({ data, w, h }, x, y) {
    const cx = Math.min(w - 1.001, Math.max(0, x)), cy = Math.min(h - 1.001, Math.max(0, y));
    const x0 = Math.floor(cx), y0 = Math.floor(cy), fx = cx - x0, fy = cy - y0, i = y0 * w + x0;
    return (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) + (data[i + w] * (1 - fx) + data[i + w + 1] * fx) * fy;
  }

  /** The center of a mark in the full photo. */
  function sharpen(img, mark, scale) {
    const cx = mark.x / scale, cy = mark.y / scale, r = Math.ceil((Math.sqrt(mark.area) / scale) * 0.95);
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(img.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(img.h - 1, Math.ceil(cy + r));
    let low = 255, high = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = img.data[y * img.w + x]; if (v < low) low = v; if (v > high) high = v; }
    const middle = (low + high) / 2;
    let n = 0, sx = 0, sy = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (img.data[y * img.w + x] < middle) { n++; sx += x; sy += y; }
    return n ? [sx / n, sy / n] : [cx, cy];
  }

  function readBits(img, map) {
    const { CODE, MARKS, cellCenter } = Sheet;
    const at = (x, y) => { const [u, v] = map(x, y); return sample(img, u, v); };
    const black = [at(...MARKS[3]), at(...MARKS[2])];
    return Array.from({ length: CODE.cols * CODE.rows }, (_, bit) => {
      const [x, y] = cellCenter(bit);
      const white = Math.max(at(x, CODE.y - 1.6), at(x, CODE.y + CODE.rows * CODE.cell + 1));
      const dark = black[0] + ((black[1] - black[0]) * (x - MARKS[3][0])) / (MARKS[2][0] - MARKS[3][0]);
      let sum = 0;
      for (const [dx, dy] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) sum += at(x + dx, y + dy);
      return sum / 5 < (white + dark) / 2 ? 1 : 0;
    });
  }

  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  /** Four marks in clockwise order when they can be the corners of a page, or null. */
  function asPage(four) {
    const cx = four.reduce((s, p) => s + p.x, 0) / 4, cy = four.reduce((s, p) => s + p.y, 0) / 4;
    const p = [...four].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    if (p.some((q, i) => cross(q, p[(i + 1) % 4], p[(i + 2) % 4]) <= 0)) return null;
    const area = (cross(p[0], p[1], p[2]) + cross(p[0], p[2], p[3])) / 2;
    const { MARK, MARKS } = Sheet;
    const expected = (area * MARK * MARK) / ((MARKS[1][0] - MARKS[0][0]) * (MARKS[3][1] - MARKS[0][1]));
    return p.every((q) => q.area > expected * 0.3 && q.area < expected * 3) ? p : null;
  }

  /** { map, bits } of the page on the photo, or null. The code says which corner is the top left, so each turn of the photo works. */
  function findPage(img) {
    const small = shrink(img, SMALL), marks = findMarks(small), n = marks.length;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
      const page = asPage([marks[a], marks[b], marks[c], marks[d]]);
      if (!page) continue;
      const corners = page.map((m) => sharpen(img, m, small.scale));
      for (let turn = 0; turn < 4; turn++) {
        const map = projection(Sheet.MARKS, corners.map((_, i) => corners[(i + turn) % 4]));
        const bits = map && readBits(img, map);
        if (bits && Sheet.decode(bits)) return { map, bits };
      }
    }
    return null;
  }

  /** The brightness of a part of the page. In bytes, because a whole class has about a thousand of them. */
  function crop(img, map, r) {
    const w = Math.round(r.w * CROP), h = Math.round(r.h * CROP), data = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [u, v] = map(r.x + (x + 0.5) / CROP, r.y + (y + 0.5) / CROP);
      data[y * w + x] = sample(img, u, v);
    }
    return { data, w, h };
  }

  const part = (list, share) => Float32Array.from(list).sort()[Math.min(list.length - 1, Math.floor(list.length * share))];

  const BOX_W = Sheet.boxRect(0, 0, 1).w * CROP, BOX_H = Sheet.boxRect(0, 0, 1).h * CROP;
  const STEP = (Sheet.boxRect(0, 1, 2).x - Sheet.boxRect(0, 0, 2).x) * CROP;

  /** How far the boxes of an answer are from their place, in pixels of the crop. */
  function shiftOf(area, boxes, pad) {
    const points = [];
    for (let b = 0; b < boxes; b++) {
      const x0 = pad + b * STEP, x1 = x0 + BOX_W, y0 = pad, y1 = y0 + BOX_H;
      for (let x = x0; x <= x1; x += 3) points.push([x, y0], [x, y1]);
      for (let y = y0; y <= y1; y += 3) points.push([x0, y], [x1, y]);
    }
    const reach = Math.floor(SEARCH * CROP);
    let best = Infinity, shift = [0, 0];
    const attempt = (dx, dy) => {
      let sum = 0;
      for (const [x, y] of points) {
        const px = Math.round(x + dx), py = Math.round(y + dy);
        sum += area.data[Math.min(area.h - 1, Math.max(0, py)) * area.w + Math.min(area.w - 1, Math.max(0, px))];
      }
      sum = sum / points.length + 0.06 * Math.hypot(dx, dy);
      if (sum < best) { best = sum; shift = [dx, dy]; }
    };
    for (let dy = -reach; dy <= reach; dy += 2) for (let dx = -reach; dx <= reach; dx += 2) attempt(dx, dy);
    const [cx, cy] = shift;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) attempt(cx + dx, cy + dy);
    return shift;
  }

  /** The ink in one box: 0 is paper, 1 is the darkest line. Null for an empty box. */
  function inkOf(area, x0, y0) {
    const inset = Math.round(EDGE * CROP), w = Math.round(BOX_W) - 2 * inset, h = Math.round(BOX_H) - 2 * inset;
    const ink = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = Math.min(area.w - 1, Math.max(0, Math.round(x0) + inset + x)), py = Math.min(area.h - 1, Math.max(0, Math.round(y0) + inset + y));
      ink[y * w + x] = area.data[py * area.w + px];
    }
    const paper = Math.max(1, part(ink, 0.8));
    for (let i = 0; i < ink.length; i++) ink[i] = Math.max(0, (paper - ink[i]) / paper);
    const darkest = part(ink, 0.985);
    if (darkest < FAINT) return null;
    for (let i = 0; i < ink.length; i++) ink[i] = Math.min(1, Math.max(0, (ink[i] - 0.05) / (darkest - 0.05)));
    return { ink, w, h };
  }

  /**
   * True when a box that seems empty has a digit close to its line: the model leaves out what is that close, because a line can be there
   * too. A line is as dark along the whole side, and paler than a pencil.
   */
  function hasInkAtSide(area, x0, y0) {
    const at = (x, y) => area.data[Math.min(area.h - 1, Math.max(0, Math.round(y0) + y)) * area.w + Math.min(area.w - 1, Math.max(0, Math.round(x0) + x))];
    const width = Math.round(BOX_W), rows = Array.from({ length: Math.round(BOX_H) - 2 * CROP }, (_, i) => i + CROP);
    const paper = Math.max(1, part(rows.flatMap((y) => Array.from({ length: width - 2 * SIDE[1] }, (_, x) => at(x + SIDE[1], y))), 0.8));
    const depths = Array.from({ length: SIDE[1] - SIDE[0] + 1 }, (_, i) => SIDE[0] + i);
    return [(d) => d, (d) => width - d].some((place) => {
      const contrast = rows.map((y) => Math.max(...depths.map((d) => (paper - at(place(d), y)) / paper)));
      const most = part(contrast, 0.65);
      return most > DARK_SIDE || most - part(contrast, 0.35) > UNEVEN_SIDE;
    });
  }

  const textOf = (digits) => digits.map((probs) => probs.indexOf(Math.max(...probs.slice(0, 10)))).join('');

  /**
   * The chances for each box with something in it. `isWhole` is false when a digit can be missing: an empty box comes between two of
   * them, or there is ink against the line of an empty box.
   */
  function readDigits(area, boxes, pad, model) {
    const [dx, dy] = shiftOf(area, boxes, pad);
    let hasLost = false;
    const all = Array.from({ length: boxes }, (_, b) => {
      const x = pad + b * STEP + dx, y = pad + dy, found = inkOf(area, x, y);
      const input = found && model.normalize(found.ink, found.w, found.h);
      if (input) return model.read(input).probs;
      hasLost ||= hasInkAtSide(area, x, y);
      return null;
    });
    const used = all.flatMap((d, i) => (d ? [i] : []));
    return { digits: used.map((i) => all[i]), isWhole: !hasLost && (!used.length || used[used.length - 1] - used[0] === used.length - 1) };
  }

  /**
   * Compares what the learner (leerling) wrote with the answer. The two limits differ on purpose: a misread digit almost never gives
   * exactly the right answer, but it easily turns a right answer into another number.
   */
  function judge(area, boxes, pad, expected, model) {
    const { digits: read, isWhole } = readDigits(area, boxes, pad, model);
    if (!read.length) return { text: '', verdict: isWhole ? 'empty' : 'unsure' };
    const text = textOf(read);
    const chance = read.reduce((all, probs, i) => all * probs[text[i]], 1);
    const isSame = Number(text) === Number(expected); // 04 is 4
    // A digit that the app missed gives a part of the answer, and a stray line gives a digit too many.
    const isPart = !isSame && (expected.includes(text) || text.includes(expected));
    if (!isWhole || isPart || chance < (isSame ? RIGHT_FROM : WRONG_FROM)) return { text, verdict: 'unsure' };
    return { text, verdict: isSame ? 'right' : 'wrong' };
  }

  /** The last column with ink beside the boxes, from column `from`, or -1. */
  function lastInk({ data, w, h }, from, pad) {
    for (let x = w - 1; x >= from; x--) {
      const column = Array.from({ length: h - 2 * pad }, (_, y) => data[(y + pad) * w + x]), paper = part(column, 0.5);
      if (column.filter((v) => v < paper * (1 - INK_BESIDE)).length >= CROP / 2) return x;
    }
    return -1;
  }

  const narrow = ({ data, w, h }, width) => ({ data: Uint8ClampedArray.from({ length: width * h }, (_, i) => data[Math.floor(i / width) * w + (i % width)]), w: width, h });

  /** One answer, and what the teacher (leerkracht) sees of it. That has a correction beside the boxes too, as the text on the sheet asks. */
  function checkAnswer(img, map, item, i, boxes, model) {
    const r = Sheet.answerRect(i, boxes), pad = 3;
    const area = crop(img, map, { x: r.x - pad, y: r.y - pad, w: r.w + pad + BESIDE, h: r.h + 2 * pad });
    const end = Math.round((r.w + 2 * pad) * CROP), last = lastInk(area, end - CROP, pad * CROP);
    const found = judge(area, boxes, pad * CROP, item.back, model);
    const verdict = last >= 0 && found.verdict !== 'right' ? 'unsure' : found.verdict;
    return { key: item.key, prompt: item.worksheet, expected: item.back, ...found, verdict, crop: narrow(area, Math.min(area.w, Math.max(end, last + 2 * CROP))) };
  }

  /** The class number (klasnummer) in the two boxes at the top, or null when it is not clear. The teacher (leerkracht) sees who it is. */
  function readNumber(img, map, model) {
    const { NUMBER } = Sheet, pad = 3;
    const area = crop(img, map, { x: NUMBER.x - pad, y: NUMBER.y - pad, w: NUMBER.w + 2 * pad, h: NUMBER.h + 2 * pad });
    const { digits, isWhole } = readDigits(area, 2, pad * CROP, model);
    const chance = digits.reduce((all, probs) => all * Math.max(...probs.slice(0, 10)), 1);
    return digits.length && isWhole && chance >= WRONG_FROM ? Number(textOf(digits)) : null;
  }

  /**
   * Checks one photo. `image` is ImageData, and `model` reads one digit.
   * @returns {{ error: 'no-page' | 'version' | 'variant' }} or {{ sheet, name, number, answers }}. The crops hold brightness, for the screen of the teacher.
   * `number` is what a learner wrote: a sheet with a printed name has the learner in its code.
   */
  function checkPhoto(image, variantId, exercise, model) {
    const img = toGray(image), page = findPage(img);
    if (!page) return { error: 'no-page' };
    const { sheet, error } = Sheet.openSheet(page.bits, variantId, exercise);
    if (error) return { error };
    const answers = sheet.items.map((item, i) => checkAnswer(img, page.map, item, i, sheet.boxes, model));
    return { sheet, name: crop(img, page.map, Sheet.NAME), number: sheet.learnerRef ? null : readNumber(img, page.map, model), answers };
  }

  globalThis.CheckScan = { checkPhoto, findPage, toGray, projection };
})();
