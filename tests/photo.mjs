// A photo of a filled-in sheet (blad), as Schoolwijs gives it to the app: the image, and where each place of the page is in it.
import './exercise.mjs';

const { answerRect, boxRect } = globalThis.CheckSheet;
const PAGE = { w: 210, h: 297 }, MARKS = { left: 14, top: 14, right: 196, bottom: 283 };

// The strokes of a few digits in a field of 1 by 1.
const STROKES = {
  0: [[0.5, 0], [0.15, 0.2], [0.1, 0.5], [0.15, 0.8], [0.5, 1], [0.85, 0.8], [0.9, 0.5], [0.85, 0.2], [0.5, 0]],
  1: [[0.25, 0.25], [0.55, 0], [0.55, 1]],
  '|': [[0.5, 0], [0.5, 1]], // a straight 1
  2: [[0.1, 0.25], [0.3, 0.03], [0.65, 0.02], [0.85, 0.25], [0.7, 0.55], [0.1, 1], [0.9, 1]],
  4: [[0.6, 0], [0.08, 0.65], [0.95, 0.65], [0.7, 0.65], [0.7, 0.35], [0.7, 1]],
};
export const canWrite = (text) => [...text].every((c) => c in STROKES);

/** From the page to the pixels of the photo, and back. `corners` are the pixels of the corner marks, clockwise from the top left. */
function mapsOf([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, det = (x1 - x2) * (y3 - y2) - (x3 - x2) * (y1 - y2);
  const g = (sx * (y3 - y2) - (x3 - x2) * sy) / det, h = ((x1 - x2) * sy - sx * (y1 - y2)) / det;
  const [a, b, c, d, e, f] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0];
  const wide = MARKS.right - MARKS.left, tall = MARKS.bottom - MARKS.top;
  const pixelAt = (x, y) => {
    const u = (x - MARKS.left) / wide, v = (y - MARKS.top) / tall, w = g * u + h * v + 1;
    return [(a * u + b * v + c) / w, (d * u + e * v + f) / w];
  };
  const pageAt = (px, py) => {
    const u = (e - f * h) * px + (c * h - b) * py + b * f - c * e, v = (f * g - d) * px + (a - c * g) * py + c * d - a * f, w = (d * h - e * g) * px + (b * g - a * h) * py + a * e - b * d;
    return [MARKS.left + (u / w) * wide, MARKS.top + (v / w) * tall];
  };
  return { pixelAt, pageAt };
}

/**
 * A photo from an angle of `items` in `boxes` boxes each. `write(answer, index)` is the text in the boxes, and `beside(answer, index)`
 * the text next to them. `shift(index, box)` is how far a digit is to the right, in mm. `light` depends on the place, from 0 to 1.
 */
export function photo({ items, boxes }, { write = () => '', beside = () => '', shift = () => 0, light = () => 1 } = {}) {
  const width = 1100, height = 1560, brightness = new Float32Array(width * height).fill(60);
  const { pixelAt, pageAt } = mapsOf([[90, 80], [1010, 110], [1040, 1480], [60, 1450]]);
  // Each part of the page knows what is on it, so a pixel does not look at all of the page.
  const parts = new Map(), partOf = (x, y) => Math.floor(x / 16) + 100 * Math.floor(y / 16);
  const put = (x1, y1, x2, y2, thing) => {
    for (const key of new Set([partOf(x1, y1), partOf(x2, y1), partOf(x1, y2), partOf(x2, y2)])) parts.set(key, [...(parts.get(key) ?? []), thing]);
  };
  const draw = (digit, x, y, w, h) => {
    const points = STROKES[digit].map(([u, v]) => [x + u * w, y + v * h]);
    for (let p = 1; p < points.length; p++) put(...points[p - 1], ...points[p], { line: [...points[p - 1], ...points[p]] });
  };
  items.forEach(({ back }, i) => {
    for (let b = 0; b < boxes; b++) {
      const r = boxRect(i, b, boxes);
      put(r.x - 0.2, r.y - 0.2, r.x + r.w + 0.2, r.y + r.h + 0.2, { box: r });
    }
    [...write(back, i)].forEach((digit, b) => {
      const r = boxRect(i, b, boxes);
      draw(digit, r.x + r.w * 0.25 + shift(i, b), r.y + r.h * 0.17, r.w * 0.5, r.h * 0.66);
    });
    const all = answerRect(i, boxes);
    [...beside(back, i)].forEach((digit, d) => draw(digit, all.x + all.w + 4 + d * 6, all.y + all.h * 0.2, 4, all.h * 0.6));
  });
  const isOnLine = ([x1, y1, x2, y2], x, y) => {
    const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - x1 - t * dx, y - y1 - t * dy) < 0.45;
  };
  const isOnBox = ({ x, y, w, h }, px, py) => {
    const toSide = Math.min(Math.abs(px - x), Math.abs(px - x - w)), toEnd = Math.min(Math.abs(py - y), Math.abs(py - y - h));
    return (toSide < 0.16 && py > y && py < y + h) || (toEnd < 0.16 && px > x && px < x + w);
  };
  for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
    const [x, y] = pageAt(px, py);
    if (x < 0 || y < 0 || x > PAGE.w || y > PAGE.h) continue;
    let v = 235;
    for (const { line, box } of parts.get(partOf(x, y)) ?? []) if (line ? isOnLine(line, x, y) : isOnBox(box, x, y)) v = Math.min(v, line ? 70 : 165);
    brightness[py * width + px] = v * light(px / width, py / height);
  }
  const data = new Uint8ClampedArray(width * height * 4);
  brightness.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  return { image: { data, width, height }, pixelAt };
}
