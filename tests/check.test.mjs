import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXERCISE, variant } from './exercise.mjs';

for (const name of ['sheet', 'scan', 'digit-model']) new Function(readFileSync(new URL(`../app/check/${name}.js`, import.meta.url), 'utf8'))();
const { CheckSheet, CheckScan, SwDigitModel } = globalThis;

const exercises = Object.fromEntries(Object.entries(EXERCISE.variants).filter(([, v]) => v.print).map(([id]) => [id, variant(id)]));
const sheetOf = (id, seed = 7, settings = {}) => CheckSheet.createSheet(id, exercises[id], { ...exercises[id].defaults, ...settings }, seed);

// The strokes of a few digits in a field of 1 by 1, so a drawn sheet has something to read.
const STROKES = {
  0: [[0.5, 0], [0.15, 0.2], [0.1, 0.5], [0.15, 0.8], [0.5, 1], [0.85, 0.8], [0.9, 0.5], [0.85, 0.2], [0.5, 0]],
  1: [[0.25, 0.25], [0.55, 0], [0.55, 1]],
  2: [[0.1, 0.25], [0.3, 0.03], [0.65, 0.02], [0.85, 0.25], [0.7, 0.55], [0.1, 1], [0.9, 1]],
  4: [[0.6, 0], [0.08, 0.65], [0.95, 0.65], [0.7, 0.65], [0.7, 0.35], [0.7, 1]],
};

/** A photo of a sheet: `write(answer, index)` gives the text in the boxes. `corners` are the pixels of the corner marks. */
function photo(sheet, { write = () => '', corners = [[90, 80], [1010, 110], [1040, 1480], [60, 1450]], table = 60, light = () => 1, hide = -1 } = {}) {
  const w = 1100, h = 1560, brightness = new Float32Array(w * h).fill(table);
  const { MARK, MARKS, CODE, PAGE, boxRect, cellCenter } = CheckSheet;
  const toPage = CheckScan.projection(corners, MARKS);
  const lines = [];
  sheet.items.forEach((item, i) => [...write(item.back, i)].forEach((digit, b) => {
    const r = boxRect(i, b, sheet.boxes);
    const points = STROKES[digit].map(([x, y]) => [r.x + r.w * (0.25 + 0.5 * x), r.y + r.h * (0.17 + 0.66 * y)]);
    for (let p = 1; p < points.length; p++) lines.push([...points[p - 1], ...points[p]]);
  }));
  const boxes = sheet.items.flatMap((_, i) => Array.from({ length: sheet.boxes }, (_, b) => boxRect(i, b, sheet.boxes)));
  const near = ([x1, y1, x2, y2], x, y) => {
    const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - x1 - t * dx, y - y1 - t * dy) < 0.45;
  };
  // Each part of the page knows its own lines, so a pixel does not look at all of them.
  const buckets = new Map();
  const place = (x, y) => Math.floor(x / 16) + 100 * Math.floor(y / 16);
  const put = (x1, y1, x2, y2, thing) => {
    for (const k of new Set([place(x1, y1), place(x2, y1), place(x1, y2), place(x2, y2)])) buckets.set(k, [...(buckets.get(k) ?? []), thing]);
  };
  for (const line of lines) put(...line, { line });
  for (const box of boxes) put(box.x - 0.2, box.y - 0.2, box.x + box.w + 0.2, box.y + box.h + 0.2, { box });
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const [x, y] = toPage(px, py);
    if (x < 0 || y < 0 || x > PAGE.w || y > PAGE.h) continue;
    let v = 235;
    MARKS.forEach(([mx, my], i) => { if (i !== hide && Math.abs(x - mx) < MARK / 2 && Math.abs(y - my) < MARK / 2) v = 25; });
    if (y > CODE.y - 4 && y < CODE.y + 8) sheet.bits.forEach((bit, i) => { const [cx, cy] = cellCenter(i); if (bit && Math.abs(x - cx) < CODE.cell / 2 && Math.abs(y - cy) < CODE.cell / 2) v = 25; });
    for (const { line, box } of buckets.get(place(x, y)) ?? []) {
      if (line ? near(line, x, y) : (Math.min(Math.abs(x - box.x), Math.abs(x - box.x - box.w)) < 0.16 && y > box.y && y < box.y + box.h) || (Math.min(Math.abs(y - box.y), Math.abs(y - box.y - box.h)) < 0.16 && x > box.x && x < box.x + box.w)) v = Math.min(v, line ? 70 : 165);
    }
    brightness[py * w + px] = v * light(px / w, py / h);
  }
  const data = new Uint8ClampedArray(w * h * 4);
  brightness.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  return { data, width: w, height: h };
}

function turned({ data, width, height }) {
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) out.set(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4), (x * height + height - 1 - y) * 4);
  return { data: out, width: height, height: width };
}

const read = (image, model = SwDigitModel) => CheckScan.checkPhoto(image, exercises, model);

test('the code on a sheet (verbeterblad) brings back the same exercises, for each variant with a print screen', () => {
  assert.deepEqual(CheckSheet.VARIANTS.map((v) => v.id), Object.keys(exercises));
  for (const id of Object.keys(exercises)) for (let seed = 0; seed < 50; seed++) {
    const made = sheetOf(id, seed * 99991);
    const { sheet } = CheckSheet.openSheet(made.bits, exercises);
    assert.equal(sheet.variant, id);
    assert.deepEqual(sheet.items, made.items);
  }
});

test('a sheet keeps the choices of the teacher (leerkracht)', () => {
  const made = sheetOf('plus-en-min-tot-100', 3, { skills: ['tot-100-brug-e'], bewerking: 'min' });
  assert.ok(made.items.every((it) => it.worksheet.includes('−')));
  assert.deepEqual(CheckSheet.openSheet(made.bits, exercises).sheet.items, made.items);
});

test('every answer fits in the boxes of its sheet', () => {
  for (const { id, boxes } of CheckSheet.VARIANTS) for (let seed = 0; seed < 30; seed++) {
    for (const item of sheetOf(id, seed, { skills: exercises[id].skills }).items) assert.ok(item.back.length <= boxes, `${id}: ${item.front}`);
  }
});

test('one or two wrong bits never open another sheet', () => {
  const { bits } = sheetOf('deeltafels');
  for (let a = 0; a < bits.length; a++) for (let b = a; b < bits.length; b++) {
    const wrong = [...bits];
    wrong[a] ^= 1;
    if (b !== a) wrong[b] ^= 1;
    assert.equal(CheckSheet.openSheet(wrong, exercises).error, 'unreadable');
  }
});

test('a sheet of an app that now makes other exercises is refused, not checked with the wrong answers', () => {
  const { bits } = sheetOf('tafeltrainer');
  const changed = { ...exercises, tafeltrainer: { ...exercises.tafeltrainer, print: { makeItems: (...args) => exercises.tafeltrainer.print.makeItems(...args).reverse() } } };
  assert.equal(CheckSheet.openSheet(bits, changed).error, 'version');
});

test('a photo from an angle, with a shadow, gives the sheet and the answers', () => {
  const sheet = sheetOf('tafeltrainer', 21, { skills: ['tafel-2', 'tafel-10'] });
  const readable = (answer) => [...answer].every((c) => c in STROKES);
  const image = photo(sheet, { write: (answer) => (readable(answer) ? answer : ''), light: (x, y) => 1 - 0.4 * x - 0.15 * y });
  const result = read(image);
  assert.deepEqual(result.sheet.items, sheet.items);
  result.answers.forEach((a, i) => {
    const expected = sheet.items[i].back;
    if (!readable(expected)) return assert.equal(a.verdict, 'empty', a.prompt);
    assert.ok(a.verdict === 'right' || a.verdict === 'unsure', `${a.prompt} ${expected}: ${a.verdict} ${a.text}`);
  });
  assert.ok(result.answers.filter((a) => a.verdict === 'right').length >= 8);
});

test('the photo can be turned', () => {
  const sheet = sheetOf('deeltafels');
  let image = photo(sheet);
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(read(image).sheet?.items, sheet.items, `${i * 90} degrees`);
    image = turned(image);
  }
});

test('a photo without a corner mark, or without a sheet, gives no result', () => {
  assert.equal(read(photo(sheetOf('deeltafels'), { hide: 2 })).error, 'no-page');
  assert.equal(read({ data: new Uint8ClampedArray(400 * 300 * 4).fill(200), width: 400, height: 300 }).error, 'no-page');
});

const model = (digits) => { let n = 0; return { normalize: (ink) => ink, read: () => digits[n++ % digits.length] }; };
const digit = (value, chance = 0.99) => ({ probs: Array.from({ length: 11 }, (_, i) => (i === value ? chance : (1 - chance) / 10)) });

test('a digit that is not clear makes the whole answer unsure, also when the other digits are right', () => {
  const sheet = sheetOf('plus-en-min-tot-20');
  const first = sheet.items[0].back, other = first === '22' ? '11' : '22';
  const image = photo(sheet, { write: (_, i) => (i === 0 ? '22' : '') });
  const verdict = (...digits) => read(image, model(digits)).answers[0].verdict;
  assert.equal(verdict(...[...other].map((d) => digit(+d))), 'wrong');
  assert.equal(verdict(digit(+other[0]), digit(+other[1], 0.7)), 'unsure');
  assert.equal(verdict(digit(+other[0]), digit(10)), 'unsure', 'something that is no digit');
});

test('it takes less to call an answer right than to call it wrong', () => {
  const sheet = sheetOf('plus-en-min-tot-20');
  const at = sheet.items.findIndex((item) => item.back.length === 1), expected = Number(sheet.items[at].back);
  const image = photo(sheet, { write: (_, i) => (i === at ? '2' : '') });
  const verdict = (value, chance) => read(image, model([digit(value, chance)])).answers[at].verdict;
  assert.equal(verdict(expected, 0.8), 'right');
  assert.equal(verdict((expected + 1) % 10, 0.8), 'unsure');
  assert.equal(verdict((expected + 1) % 10, 0.99), 'wrong');
  assert.equal(verdict(expected, 0.4), 'unsure');
});

test('the learner (leerling) may start in any box, but an empty box between two digits is unsure', () => {
  const sheet = sheetOf('tafeltrainer');
  const { boxRect } = CheckSheet;
  const blank = photo(sheet);
  const at = (...boxes) => {
    const image = { ...blank, data: blank.data.slice() };
    const map = CheckScan.projection(CheckSheet.MARKS, [[90, 80], [1010, 110], [1040, 1480], [60, 1450]]);
    for (const b of boxes) {
      const r = boxRect(0, b, sheet.boxes);
      for (let y = 0.25; y < 0.75; y += 0.02) for (let x = 0.45; x < 0.6; x += 0.02) {
        const [u, v] = map(r.x + r.w * x, r.y + r.h * y).map(Math.round);
        image.data.fill(40, (v * image.width + u) * 4, (v * image.width + u) * 4 + 3);
      }
    }
    return read(image, model([digit(1)])).answers[0];
  };
  assert.equal(at(0).text, '1');
  assert.equal(at(2).text, '1');
  assert.equal(at(1, 2).text, '11');
  assert.equal(at(0, 2).verdict, 'unsure');
});
