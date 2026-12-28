import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXERCISE, variant } from './exercise.mjs';

for (const name of ['personal', 'sheet', 'scan', 'digit-model', 'camera', 'demo']) new Function(readFileSync(new URL(`../app/check/${name}.js`, import.meta.url), 'utf8'))();
const { CheckCamera, CheckSheet, CheckScan, CheckPersonal, CheckDemo, SwDigitModel } = globalThis;

const exercises = Object.fromEntries(Object.entries(EXERCISE.variants).filter(([, v]) => v.print).map(([id]) => [id, variant(id)]));
const sheetOf = (id, seed = 7, settings = {}) => CheckSheet.createSheet(id, exercises[id], { ...exercises[id].defaults, ...settings }, seed);

// The strokes of a few digits in a field of 1 by 1, so a drawn sheet has something to read.
const STROKES = {
  0: [[0.5, 0], [0.15, 0.2], [0.1, 0.5], [0.15, 0.8], [0.5, 1], [0.85, 0.8], [0.9, 0.5], [0.85, 0.2], [0.5, 0]],
  1: [[0.25, 0.25], [0.55, 0], [0.55, 1]],
  '|': [[0.5, 0], [0.5, 1]], // a straight 1
  2: [[0.1, 0.25], [0.3, 0.03], [0.65, 0.02], [0.85, 0.25], [0.7, 0.55], [0.1, 1], [0.9, 1]],
  4: [[0.6, 0], [0.08, 0.65], [0.95, 0.65], [0.7, 0.65], [0.7, 0.35], [0.7, 1]],
};

/** A photo of a sheet: `write(answer, index)` gives the text in the boxes, and `shift(index, box)` how far a digit is to the right, in mm. `beside(answer, index)` stands next to the boxes. `corners` are the pixels of the corner marks. */
function photo(sheet, { write = () => '', beside = () => '', shift = () => 0, corners = [[90, 80], [1010, 110], [1040, 1480], [60, 1450]], table = 60, light = () => 1, hide = -1 } = {}) {
  const w = 1100, h = 1560, brightness = new Float32Array(w * h).fill(table);
  const { MARK, MARKS, CODE, PAGE, boxRect, cellCenter } = CheckSheet;
  const toPage = CheckScan.projection(corners, MARKS);
  const lines = [];
  sheet.items.forEach((item, i) => [...write(item.back, i)].forEach((digit, b) => {
    const r = boxRect(i, b, sheet.boxes);
    const points = STROKES[digit].map(([x, y]) => [r.x + r.w * (0.25 + 0.5 * x) + shift(i, b), r.y + r.h * (0.17 + 0.66 * y)]);
    for (let p = 1; p < points.length; p++) lines.push([...points[p - 1], ...points[p]]);
  }));
  sheet.items.forEach((item, i) => [...beside(item.back, i)].forEach((digit, d) => {
    const { x, y, w, h } = CheckSheet.answerRect(i, sheet.boxes), points = STROKES[digit].map(([px, py]) => [x + w + 4 + d * 6 + 4 * px, y + h * (0.2 + 0.6 * py)]);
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
    if (y > CODE.y - 4 && y < CODE.y + CODE.rows * CODE.cell + 1) sheet.bits.forEach((bit, i) => { const [cx, cy] = cellCenter(i); if (bit && Math.abs(x - cx) < CODE.cell / 2 && Math.abs(y - cy) < CODE.cell / 2) v = 25; });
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

/** Opens a sheet as the app of `id` does. */
const open = (bits, id, own = exercises) => CheckSheet.openSheet(bits, id, own[id]);
const read = (image, id = 'tafeltrainer', model = SwDigitModel) => CheckScan.checkPhoto(image, id, exercises[id], model);

test('the code on a sheet (verbeterblad) brings back the same exercises, for each variant with a print screen', () => {
  assert.deepEqual(CheckSheet.VARIANTS.map((v) => v.id), Object.keys(exercises));
  for (const id of Object.keys(exercises)) for (let seed = 0; seed < 50; seed++) {
    const made = sheetOf(id, seed * 99991);
    const { sheet } = open(made.bits, id);
    assert.deepEqual(sheet.items, made.items);
  }
});

test('a sheet keeps the choices of the teacher (leerkracht)', () => {
  const made = sheetOf('plus-en-min-tot-100', 3, { skills: ['tot-100-brug-e'], bewerking: 'min' });
  assert.ok(made.items.every((it) => it.worksheet.includes('−')));
  assert.deepEqual(open(made.bits, 'plus-en-min-tot-100').sheet.items, made.items);
});

test('a sheet of another variant is refused', () => {
  assert.equal(open(sheetOf('deeltafels').bits, 'tafeltrainer').error, 'variant');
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
    assert.equal(open(wrong, 'deeltafels').error, 'unreadable');
  }
});

test('a sheet of an app that now makes other exercises is refused, not checked with the wrong answers', () => {
  const { bits } = sheetOf('tafeltrainer');
  const changed = { ...exercises, tafeltrainer: { ...exercises.tafeltrainer, print: { ...exercises.tafeltrainer.print, makeItems: (...args) => exercises.tafeltrainer.print.makeItems(...args).reverse() } } };
  assert.equal(open(bits, 'tafeltrainer', changed).error, 'version');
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
    assert.deepEqual(read(image, 'deeltafels').sheet?.items, sheet.items, `${i * 90} degrees`);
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
  const verdict = (...digits) => read(image, 'plus-en-min-tot-20', model(digits)).answers[0].verdict;
  assert.equal(verdict(...[...other].map((d) => digit(+d))), 'wrong');
  assert.equal(verdict(digit(+other[0]), digit(+other[1], 0.7)), 'unsure');
  assert.equal(verdict(digit(+other[0]), digit(10)), 'unsure', 'something that is no digit');
});

test('it takes less to call an answer right than to call it wrong', () => {
  const sheet = sheetOf('plus-en-min-tot-20');
  const at = sheet.items.findIndex((item) => item.back.length === 1), expected = Number(sheet.items[at].back);
  const image = photo(sheet, { write: (_, i) => (i === at ? '2' : '') });
  const verdict = (value, chance) => read(image, 'plus-en-min-tot-20', model([digit(value, chance)])).answers[at].verdict;
  assert.equal(verdict(expected, 0.8), 'right');
  assert.equal(verdict((expected + 1) % 10, 0.8), 'unsure');
  assert.equal(verdict((expected + 1) % 10, 0.99), 'wrong');
  assert.equal(verdict(expected, 0.4), 'unsure');
});

test('a zero in front does not make a right answer wrong', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), at = sheet.items.findIndex((item) => item.back === '4');
  const image = photo(sheet, { write: (answer, i) => (i === at ? `0${answer}` : '') });
  const answer = read(image, 'plus-en-min-tot-20').answers[at];
  assert.deepEqual([answer.text, answer.verdict], ['04', 'right']);
});

test('a digit against the line of its box never gets lost in silence', () => {
  const sheet = sheetOf('tafeltrainer', 21, { skills: ['tafel-2', 'tafel-7'] });
  const own = sheet.items.flatMap(({ back }, i) => (/^1[0124]$/.test(back) ? [i] : []));
  assert.ok(own.length >= 5);
  const toLine = (mm) => mm - CheckSheet.boxRect(0, 0, 3).w / 2; // brings the middle of the 1 this far from the left line
  for (const mm of [0.5, 0.7, 0.9, 1.1, 1.3]) {
    const { answers } = read(photo(sheet, { write: (answer, i) => (own.includes(i) ? answer.replace('1', '|') : ''), shift: (_, b) => (b === 0 ? toLine(mm) : 0) }));
    for (const i of own) assert.ok(answers[i].verdict === 'unsure' || (answers[i].verdict === 'right' && answers[i].text === sheet.items[i].back), `${mm} mm, ${sheet.items[i].back}: ${answers[i].text} ${answers[i].verdict}`);
  }
});

test('one digit of a longer answer, or more digits than the answer has, is for the teacher (leerkracht)', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), two = sheet.items.findIndex((item) => item.back.length === 2), one = sheet.items.findIndex((item) => /^[4-9]$/.test(item.back));
  const verdict = (at, text) => read(photo(sheet, { write: (_, i) => (i === at ? '2'.repeat(text.length) : '') }), 'plus-en-min-tot-20', model([...text].map((d) => digit(+d)))).answers[at].verdict;
  const { back } = sheet.items[two];
  assert.equal(verdict(two, back[1]), 'unsure');
  assert.equal(verdict(one, `1${sheet.items[one].back}`), 'unsure');
  assert.equal(verdict(one, '33'), 'wrong');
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
    return read(image, 'tafeltrainer', model([digit(1)])).answers[0];
  };
  assert.equal(at(0).text, '1');
  assert.equal(at(2).text, '1');
  assert.equal(at(1, 2).text, '11');
  assert.equal(at(0, 2).verdict, 'unsure');
});

const learner = (scores = {}) => ({ id: '3f0a61', name: 'Noor', number: 7, scores });
const wrong = (...ids) => Object.fromEntries(ids.map((id) => [id, [0]]));
const countOf = (items) => items.reduce((n, { key }) => n.set(key, (n.get(key) ?? 0) + 1), new Map());

test('every sum of the print screen is an item (opgave) of the app, with the same answer', () => {
  for (const [id, exercise] of Object.entries(exercises)) {
    const settings = { skills: exercise.skills, bewerking: 'beide' }, pool = CheckPersonal.poolOf(exercise, settings);
    const keys = new Set(pool.map((sum) => sum.key));
    for (const sum of pool) assert.equal(exercise.itemFromId(sum.id)?.correct, sum.back, `${id}: ${sum.id}`);
    for (const { key } of exercise.print.makeItems(settings, { count: 500, kind: 'worksheet', rnd: Math.random })) assert.ok(keys.has(key), key);
  }
});

test('a sum is hard when it went wrong, until it goes well again', () => {
  const pool = CheckPersonal.poolOf(exercises.tafeltrainer, { skills: ['tafel-7'] });
  const hard = CheckPersonal.hardSums(pool, { '7x8': [0, 0], '7x6': [1, 0], '7x3': [0, 1, 1, 1], '7x2': [1], '9x9': [0] });
  assert.deepEqual(hard.map((place) => pool[place].id), ['7x8', '7x6']);
});

test('a sheet with a name has mostly the hard sums of that learner (leerling), and the code brings them back', () => {
  for (const id of Object.keys(exercises)) for (const skills of [exercises[id].skills, exercises[id].skills.slice(-1)]) {
    const settings = { skills, bewerking: 'beide' };
    const own = CheckPersonal.poolOf(exercises[id], settings).filter((_, i) => i % 5 === 0).slice(0, 30).map((sum) => sum.id);
    const made = CheckSheet.createSheet(id, exercises[id], settings, 12345, learner(wrong(...own)));
    assert.equal(made.bits.length, CheckSheet.CODE.cols * CheckSheet.CODE.rows);
    const { sheet } = open(made.bits, id);
    assert.deepEqual(sheet.items, made.items, id);
    assert.equal(sheet.learnerRef, CheckSheet.learnerRef('3f0a61'));
    assert.ok(sheet.id.length <= 64);
    const hard = made.items.filter((item) => own.some((o) => o === item.key || o.endsWith(`_${item.key}`)));
    // 20 places are for hard sums. By chance, a few of the other 10 are hard too.
    assert.ok(hard.length >= Math.min(16, own.length * 2) && hard.length <= 24, `${id}: ${hard.length}`);
  }
});

test('a hard sum comes at most twice when there are enough others, and never twice in a row', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { items } = CheckSheet.createSheet('tafeltrainer', exercises.tafeltrainer, { skills: ['tafel-7', 'tafel-8'] }, seed, learner(wrong('7x8', '8x7', '8x6')));
    assert.equal(items.length, 30);
    const count = countOf(items);
    assert.ok([...count.values()].every((n) => n <= 2));
    assert.equal(count.get('7x8'), 2);
    items.forEach((item, i) => assert.notEqual(item.key, items[i - 1]?.key));
  }
});

test('a sheet is always full, also when every sum of one table is hard', () => {
  const all = CheckPersonal.poolOf(exercises.tafeltrainer, { skills: ['tafel-7'] }).map((sum) => sum.id);
  for (const own of [all, all.slice(1), all.slice(0, 1)]) {
    const { items } = CheckSheet.createSheet('tafeltrainer', exercises.tafeltrainer, { skills: ['tafel-7'] }, 5, learner(wrong(...own)));
    assert.equal(items.filter(Boolean).length, 30);
    assert.ok(Math.max(...countOf(items).values()) <= 4);
  }
});

test('a learner without results gets the same mix as a sheet without a name', () => {
  const made = CheckSheet.createSheet('deeltafels', exercises.deeltafels, exercises.deeltafels.defaults, 9, learner());
  assert.deepEqual(made.items, sheetOf('deeltafels', 9).items);
  assert.equal(open(sheetOf('deeltafels', 9).bits, 'deeltafels').sheet.learnerRef, 0);
});

test('a checked sheet becomes answers that fit the manifest, without what was left open', () => {
  const settings = { skills: ['tot-20-met-brug'], bewerking: 'plus' };
  const { sheet } = open(CheckSheet.createSheet('plus-en-min-tot-20', exercises['plus-en-min-tot-20'], settings, 3).bits, 'plus-en-min-tot-20');
  const verdicts = [['right', '?'], ['wrong', null], ['empty', ''], ['marked', '4']];
  const answers = sheet.items.slice(0, 4).map((item, i) => ({ key: item.key, expected: item.back, verdict: verdicts[i][0], text: verdicts[i][1] ?? String(Number(item.back) + 1) }));
  const [right, wrongOne, marked, ...rest] = CheckPersonal.answersOf(exercises['plus-en-min-tot-20'], sheet, answers);
  assert.equal(rest.length, 0);
  assert.deepEqual(right, { item: `tot-20-met-brug_${answers[0].key}`, skills: ['tot-20-met-brug'], expected: answers[0].expected, correct: true, response: answers[0].expected });
  assert.equal(wrongOne.correct, false);
  assert.equal(wrongOne.response, answers[1].text);
  assert.equal(wrongOne.errorType, 'een-ernaast');
  assert.deepEqual([marked.correct, 'response' in marked, 'errorType' in marked], [false, false, false]);
});

test('a correction beside the boxes is on the picture for the teacher (leerkracht), who decides', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), at = sheet.items.findIndex((item) => item.back.length === 2);
  const answersOf = (beside, digits) => read(photo(sheet, { write: (_, i) => (i === at ? '22' : ''), beside: (_, i) => (i === at ? beside : '') }), 'plus-en-min-tot-20', model(digits)).answers;
  const other = sheet.items[at].back === '22' ? '11' : '22', wrong = [...other].map((d) => digit(+d)), right = [...sheet.items[at].back].map((d) => digit(+d));
  const [plain, corrected] = [answersOf('', wrong), answersOf('12', wrong)];
  assert.deepEqual([plain[at].verdict, corrected[at].verdict], ['wrong', 'unsure']);
  assert.ok(corrected[at].crop.w - plain[at].crop.w > 12 * 6, 'the picture has both digits beside the boxes');
  assert.ok(corrected.every((a, i) => i === at || a.crop.w === plain[at].crop.w), 'the pictures of the others stay small');
  assert.ok(answersOf('12', wrong).every((a, i) => i === at || a.verdict === 'empty'));
  assert.equal(answersOf('12', right)[at].verdict, 'right', 'a sum beside a right answer');
});

test('the class number (klasnummer) on a sheet without a name is read, or left to the teacher (leerkracht)', () => {
  const { NUMBER } = CheckSheet, sheet = sheetOf('deeltafels'), image = photo(sheet);
  const map = CheckScan.projection(CheckSheet.MARKS, [[90, 80], [1010, 110], [1040, 1480], [60, 1450]]);
  for (let y = 0.2; y < 0.8; y += 0.01) for (let x = 0.2; x < 0.28; x += 0.01) {
    const [u, v] = map(NUMBER.x + NUMBER.w * x, NUMBER.y + NUMBER.h * y).map(Math.round);
    image.data.fill(40, (v * image.width + u) * 4, (v * image.width + u) * 4 + 3);
  }
  assert.equal(read(image, 'deeltafels', model([digit(1)])).number, 1);
  assert.equal(read(image, 'deeltafels', model([digit(1, 0.4)])).number, null);
  assert.equal(read(photo(sheet), 'deeltafels').number, null);
  assert.equal(read(photo(CheckSheet.createSheet('deeltafels', exercises.deeltafels, {}, 1, learner())), 'deeltafels').number, null);
});

test('the camera takes a sheet one time, when it is still, and the next one after the table is empty', () => {
  const sheet = sheetOf('tafeltrainer', 5), taken = [];
  const still = photo(sheet), moved = photo(sheet, { corners: [[190, 80], [1090, 110], [1095, 1480], [160, 1450]] });
  const empty = photo(sheet, { corners: [[90, 80], [1010, 110], [1040, 1480], [60, 1450]], light: () => 0 });
  const look = CheckCamera.createLook(() => `blad ${taken.push(1)}`);
  const said = [moved, still, still, still, still, empty, still, still, empty, empty, empty, still, still].map((image) => look(image) ?? '');
  assert.deepEqual(said, ['', '', 'blad 1', '', '', '', '', '', '', '', '', '', 'blad 2']);
});

test('the camera takes the next sheet of a pile at once, because its code differs', () => {
  const of = (id, seed) => photo(CheckSheet.createSheet('tafeltrainer', exercises.tafeltrainer, {}, seed, { ...learner(), id }));
  const [first, second] = [of('a1', 1), of('b2', 2)];
  let n = 0;
  const look = CheckCamera.createLook(() => `blad ${++n}`);
  assert.deepEqual([first, first, second, second, second, first, first].map((image) => look(image) ?? ''), ['', 'blad 1', '', 'blad 2', '', '', 'blad 3']);
});

test('Schoolwijs shows its camera, and the first image already says what to do', async () => {
  const said = [], blank = photo(sheetOf('tafeltrainer', 5), { light: () => 0 });
  await CheckCamera.run({ onSheet: () => '', camera: { open: async (onImage) => { for (let i = 0; i < 2; i++) said.push(await onImage(blank)); } } });
  assert.deepEqual(said, ['Hou een blad stil in beeld.', undefined]);
});

test('the invented class gives each learner (leerling) own hard sums, and stores nothing', async () => {
  for (const [id, exercise] of Object.entries(exercises)) {
    const { classmates, ofClass, add } = CheckDemo.classOf(exercise), scores = await ofClass(), pool = CheckPersonal.poolOf(exercise, exercise.defaults);
    const hard = classmates.map((one) => CheckPersonal.hardSums(pool, scores[one.id]).join());
    assert.ok(hard.every(Boolean), id);
    assert.ok(new Set(hard).size >= 4, id);
    assert.deepEqual(await add({ learner: classmates[0].id }), { added: true });
    assert.deepEqual(await ofClass(), scores);
  }
});
