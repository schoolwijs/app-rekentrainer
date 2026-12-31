import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE, variant } from './exercise.mjs';
import { canWrite, photo } from './photo.mjs';
import { loadPdfLib, pdfHelpers } from './pdf.mjs';

const { CheckSheet, CheckScan, CheckPersonal } = globalThis;

const exercises = Object.fromEntries(Object.entries(EXERCISE.variants).filter(([, v]) => v.print).map(([id]) => [id, variant(id)]));
const allOf = (id) => ({ skills: exercises[id].skills, bewerking: 'beide' });
const learner = (scores = {}) => ({ id: '3f0a61', alias: 'Noor', number: 7, scores });
const wrong = (...ids) => Object.fromEntries(ids.map((id) => [id, [0]]));
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const countOf = (items) => items.reduce((n, { key }) => n.set(key, (n.get(key) ?? 0) + 1), new Map());

/** A new sheet (blad) of a variant, with what the app needs to mark it. */
function sheetOf(id, { settings, seed = 7, scores } = {}) {
  const own = { ...exercises[id].defaults, ...settings };
  return { id, settings: own, boxes: exercises[id].print.boxes, ...CheckSheet.createSheet(exercises[id].print, own, learner(scores), seed) };
}
/** Schoolwijs gives the data back with zeros after it, up to the most that fits. */
const filledUp = (data) => data.padEnd(170, '0');
const open = ({ id, settings, data }) => CheckSheet.openSheet(exercises[id].print, settings, filledUp(data));

/** Marks (nakijken) a photo of a sheet, as the engine asks it. */
const mark = ({ id, settings, data }, { image, pixelAt }, { model, classmates = [learner()] } = {}) =>
  CheckScan.markSheet(exercises[id], { image, pixelAt, data: filledUp(data), settings, classmates }, model);

const model = (digits) => { let n = 0; return { normalize: (ink) => ink, read: () => digits[n++ % digits.length] }; };
const digit = (value, chance = 0.99) => ({ probs: Array.from({ length: 11 }, (_, i) => (i === value ? chance : (1 - chance) / 10)) });
const digits = (text) => [...text].map((c) => digit(+c));

test('the data of a sheet (blad) brings back the same sums, for each variant with sums on paper', () => {
  for (const id of Object.keys(exercises)) for (let seed = 0; seed < 50; seed++) {
    const sheet = sheetOf(id, { seed: seed * 99991 });
    assert.match(sheet.data, /^[01]{1,170}$/);
    assert.deepEqual(open(sheet), { learnerRef: CheckSheet.learnerRef('3f0a61'), items: sheet.items });
  }
});

test('every answer fits in the boxes of its sheet', () => {
  for (const id of Object.keys(exercises)) for (let seed = 0; seed < 30; seed++) {
    const { items, boxes } = sheetOf(id, { seed, settings: allOf(id) });
    for (const item of items) assert.ok(item.back.length <= boxes, `${id}: ${item.front}`);
  }
});

test('a sheet with other settings, other sums or another place for the boxes is refused, not marked with the wrong answers', () => {
  const sheet = sheetOf('plus-en-min-tot-100'), { print } = exercises['plus-en-min-tot-100'];
  assert.ok(open(sheet));
  for (const settings of [{ skills: ['tot-100-brug-e'] }, { bewerking: 'min' }]) assert.equal(open({ ...sheet, settings: { ...sheet.settings, ...settings } }), null);
  const other = (changes) => CheckSheet.openSheet({ ...print, ...changes }, sheet.settings, sheet.data);
  assert.equal(other({ makeItems: (...args) => print.makeItems(...args).reverse() }), null);
  assert.equal(other({ boxes: 2 }), null);
  assert.equal(mark({ ...sheet, settings: { ...sheet.settings, bewerking: 'min' } }, {}), null);
});

test('data with a hard sum (moeilijke som) that is not in the choices is refused', () => {
  const sheet = sheetOf('tafeltrainer', { settings: { skills: ['tafel-7'] }, scores: wrong('7x8') });
  assert.equal(sheet.data.length, 62 + 4);
  assert.ok(open(sheet));
  assert.equal(open({ ...sheet, data: `${sheet.data.slice(0, -4)}1111` }), null);
});

test('a photo from an angle, with a shadow, gives the answers of the sheet', () => {
  const sheet = sheetOf('tafeltrainer', { seed: 21, settings: { skills: ['tafel-2', 'tafel-10'] } });
  const { learner: owner, answers } = mark(sheet, photo(sheet, { write: (answer) => (canWrite(answer) ? answer : ''), light: (x, y) => 1 - 0.4 * x - 0.15 * y }));
  assert.equal(owner, '3f0a61');
  answers.forEach(({ prompt, expected, verdict, response }, i) => {
    assert.equal(expected, sheet.items[i].back);
    if (!canWrite(expected)) return assert.equal(verdict, 'empty', prompt);
    assert.ok(verdict === 'correct' || verdict === 'unsure', `${prompt} ${expected}: ${verdict} ${response}`);
  });
  assert.ok(answers.filter(({ verdict }) => verdict === 'correct').length >= 8);
});

test('an answer has the item (opgave), the skill (vaardigheid) and the kind of mistake (fouttype) of the same sum on the screen', () => {
  const sheet = sheetOf('plus-en-min-tot-20', { settings: { skills: ['tot-20-met-brug'], bewerking: 'plus' } }), picture = photo(sheet, { write: () => '22' });
  const oneMore = sheet.items.flatMap(({ back }) => digits(String(Number(back) + 1).padStart(2, '0')));
  mark(sheet, picture, { model: model(oneMore) }).answers.forEach(({ area, ...answer }, i) => {
    const { key, back, worksheet } = sheet.items[i];
    assert.deepEqual(answer, {
      item: `tot-20-met-brug_${key}`, skills: ['tot-20-met-brug'], prompt: worksheet.replace(' =', ''), expected: back,
      verdict: 'wrong', response: String(Number(back) + 1).padStart(2, '0'), errorType: 'een-ernaast',
    });
    const box = CheckSheet.answerRect(i, sheet.boxes);
    assert.ok(area.x < box.x && area.y < box.y && area.x + area.w > box.x + box.w && area.y + area.h > box.y + box.h);
  });
  // Only a wrong answer says what the learner (leerling) wrote.
  const right = mark(sheet, picture, { model: model(sheet.items.flatMap(({ back }) => digits(back))) }).answers;
  for (const answer of right) assert.deepEqual(Object.keys(answer), ['item', 'skills', 'prompt', 'expected', 'verdict', 'area']);
  assert.ok(right.every(({ verdict }) => verdict === 'correct'));
});

test('a sheet of someone who is not in the class (klas), or of one of two that it cannot tell apart, has no learner (leerling)', () => {
  const sheet = sheetOf('deeltafels'), picture = photo(sheet), owner = (...ids) => mark(sheet, picture, { classmates: ids.map((id) => ({ id })) }).learner;
  assert.equal(owner('b2', '3f0a61', 'c3'), '3f0a61');
  assert.equal(owner('b2', 'c3'), null);
  assert.equal(owner(), null);
  assert.equal(owner('3f0a61', '3f0a61'), null);
});

test('a digit that is not clear makes the whole answer unsure, also when the other digits are right', () => {
  const sheet = sheetOf('plus-en-min-tot-20');
  const first = sheet.items[0].back, other = first === '22' ? '11' : '22';
  const image = photo(sheet, { write: (_, i) => (i === 0 ? '22' : '') });
  const verdict = (...probs) => mark(sheet, image, { model: model(probs) }).answers[0].verdict;
  assert.equal(verdict(...digits(other)), 'wrong');
  assert.equal(verdict(digit(+other[0]), digit(+other[1], 0.7)), 'unsure');
  assert.equal(verdict(digit(+other[0]), digit(10)), 'unsure', 'something that is no digit');
});

test('it takes less to call an answer right than to call it wrong', () => {
  const sheet = sheetOf('plus-en-min-tot-20');
  const at = sheet.items.findIndex((item) => item.back.length === 1), expected = Number(sheet.items[at].back);
  const image = photo(sheet, { write: (_, i) => (i === at ? '2' : '') });
  const verdict = (value, chance) => mark(sheet, image, { model: model([digit(value, chance)]) }).answers[at].verdict;
  assert.equal(verdict(expected, 0.8), 'correct');
  assert.equal(verdict((expected + 1) % 10, 0.8), 'unsure');
  assert.equal(verdict((expected + 1) % 10, 0.99), 'wrong');
  assert.equal(verdict(expected, 0.4), 'unsure');
});

test('a zero in front does not make a right answer wrong', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), at = sheet.items.findIndex((item) => item.back === '4');
  const image = photo(sheet, { write: (answer, i) => (i === at ? `0${answer}` : '') });
  assert.equal(mark(sheet, image).answers[at].verdict, 'correct');
});

test('a digit against the line of its box never gets lost in silence', () => {
  const sheet = sheetOf('tafeltrainer', { seed: 21, settings: { skills: ['tafel-2', 'tafel-7'] } });
  const own = sheet.items.flatMap(({ back }, i) => (/^1[0124]$/.test(back) ? [i] : []));
  assert.ok(own.length >= 5);
  const toLine = (mm) => mm - CheckSheet.boxRect(0, 0, 3).w / 2; // brings the middle of the 1 this far from the left line
  for (const mm of [0.5, 0.7, 0.9, 1.1, 1.3]) {
    const { answers } = mark(sheet, photo(sheet, { write: (answer, i) => (own.includes(i) ? answer.replace('1', '|') : ''), shift: (_, b) => (b === 0 ? toLine(mm) : 0) }));
    for (const i of own) assert.ok(['unsure', 'correct'].includes(answers[i].verdict), `${mm} mm, ${sheet.items[i].back}: ${answers[i].response} ${answers[i].verdict}`);
  }
});

test('one digit of a longer answer, or more digits than the answer has, is for the teacher (leerkracht)', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), two = sheet.items.findIndex((item) => item.back.length === 2), one = sheet.items.findIndex((item) => /^[4-9]$/.test(item.back));
  const verdict = (at, text) => mark(sheet, photo(sheet, { write: (_, i) => (i === at ? '2'.repeat(text.length) : '') }), { model: model(digits(text)) }).answers[at].verdict;
  const { back } = sheet.items[two];
  assert.equal(verdict(two, back[1]), 'unsure');
  assert.equal(verdict(one, `1${sheet.items[one].back}`), 'unsure');
  assert.equal(verdict(one, '33'), 'wrong');
});

test('the learner (leerling) may start in any box, but an empty box between two digits is unsure', () => {
  const sheet = sheetOf('tafeltrainer'), at = sheet.items.findIndex(({ back }) => !back.includes('1'));
  const read = (text) => {
    const written = photo(sheet, { write: (_, i) => (i === at ? text.replaceAll(' ', '') : ''), shift: (_, b) => ([...text].flatMap((c, i) => (c === ' ' ? [] : [i]))[b] - b) * 9.5 });
    const { verdict, response } = mark(sheet, written, { model: model([digit(1)]) }).answers[at];
    return response ?? verdict;
  };
  assert.deepEqual([read('1'), read('  1'), read(' 11'), read('1 1')], ['1', '1', '11', 'unsure']);
});

test('every sum on paper is an item (opgave) of the app, with the same answer', () => {
  for (const [id, exercise] of Object.entries(exercises)) {
    const settings = { skills: exercise.skills, bewerking: 'beide' }, pool = CheckPersonal.poolOf(exercise.print, settings);
    const keys = new Set(pool.map((sum) => sum.key));
    for (const sum of pool) assert.equal(exercise.itemFromId(sum.id)?.correct, sum.back, `${id}: ${sum.id}`);
    for (const { key } of exercise.print.makeItems(settings, { count: 500, kind: 'worksheet', rnd: Math.random })) assert.ok(keys.has(key), key);
  }
});

test('a sum is hard when it went wrong, until it goes well again', () => {
  const pool = CheckPersonal.poolOf(exercises.tafeltrainer.print, { skills: ['tafel-7'] });
  const hard = CheckPersonal.hardSums(pool, { '7x8': [0, 0], '7x6': [1, 0], '7x3': [0, 1, 1, 1], '7x2': [1], '9x9': [0] });
  assert.deepEqual(hard.map((place) => pool[place].id), ['7x8', '7x6']);
});

test('the cards (drilkaartjes) of one learner have each hard sum, and then the usual sums', () => {
  for (const [id, { print, skills }] of Object.entries(exercises)) for (const count of [18, 45, 90]) {
    const settings = { skills, bewerking: 'beide' }, own = CheckPersonal.poolOf(print, settings).filter((_, i) => i % 13 === 0).slice(0, 9).map((sum) => sum.id);
    const keys = own.map((o) => o.replace(/^.*_/, '')), rnd = seeded(5);
    const items = print.makeItems(settings, { count, kind: 'cards', rnd, scores: wrong(...own) });
    assert.equal(items.length, count, id);
    for (const key of keys) assert.ok(items.some((item) => item.key === key), `${id}: ${key}`);
    items.forEach((item, i) => assert.notEqual(item.key, items[i - 1]?.key));
    // Without a hard sum, a learner gets the same mix as the class.
    const usual = (how) => print.makeItems(settings, { count, kind: 'cards', rnd: seeded(5), ...how });
    assert.deepEqual(usual({ scores: { [own[0]]: [1, 1] } }), usual());
  }
});

test('a sheet has mostly the hard sums of its learner (leerling), and the data brings them back', () => {
  for (const id of Object.keys(exercises)) for (const skills of [exercises[id].skills, exercises[id].skills.slice(-1)]) {
    const settings = { skills, bewerking: 'beide' };
    const own = CheckPersonal.poolOf(exercises[id].print, settings).filter((_, i) => i % 5 === 0).slice(0, 30).map((sum) => sum.id);
    const sheet = sheetOf(id, { settings, seed: 12345, scores: wrong(...own) });
    assert.ok(sheet.data.length <= 170, `${id}: ${sheet.data.length}`);
    assert.deepEqual(open(sheet).items, sheet.items, id);
    const hard = sheet.items.filter((item) => own.includes(item.id));
    // 20 places are for hard sums. By chance, a few of the other 10 are hard too.
    assert.ok(hard.length >= Math.min(16, own.length * 2) && hard.length <= 24, `${id}: ${hard.length}`);
  }
});

test('a hard sum comes at most twice when there are enough others, and never twice in a row', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { items } = sheetOf('tafeltrainer', { settings: { skills: ['tafel-7', 'tafel-8'] }, seed, scores: wrong('7x8', '8x7', '8x6') });
    assert.equal(items.length, 30);
    const count = countOf(items);
    assert.ok([...count.values()].every((n) => n <= 2));
    assert.equal(count.get('7x8'), 2);
    items.forEach((item, i) => assert.notEqual(item.key, items[i - 1]?.key));
  }
});

test('a sheet is always full, also when every sum of one table is hard', () => {
  const settings = { skills: ['tafel-7'] }, all = CheckPersonal.poolOf(exercises.tafeltrainer.print, settings).map((sum) => sum.id);
  for (const own of [all, all.slice(1), all.slice(0, 1)]) {
    const { items } = sheetOf('tafeltrainer', { settings, seed: 5, scores: wrong(...own) });
    assert.equal(items.filter(Boolean).length, 30);
    assert.ok(Math.max(...countOf(items).values()) <= 4);
  }
});

test('the picture of an answer has a correction beside the boxes, and the teacher (leerkracht) decides', () => {
  const sheet = sheetOf('plus-en-min-tot-20'), at = sheet.items.findIndex((item) => item.back.length === 2), { back } = sheet.items[at];
  const answersOf = (beside, text) => mark(sheet, photo(sheet, { write: (_, i) => (i === at ? '22' : ''), beside: (_, i) => (i === at ? beside : '') }), { model: model(digits(text)) }).answers;
  const other = back === '22' ? '11' : '22', plain = answersOf('', other), corrected = answersOf('12', other);
  assert.deepEqual([plain[at].verdict, corrected[at].verdict], ['wrong', 'unsure']);
  assert.ok(corrected[at].area.w - plain[at].area.w > 12, 'the picture has both digits beside the boxes');
  assert.ok(corrected.every((a, i) => i === at || (a.verdict === 'empty' && a.area.w === plain[at].area.w)), 'the pictures of the others stay small');
  assert.equal(answersOf('12', back)[at].verdict, 'correct', 'a sum beside a right answer');
});

test('a sheet has a name, a number (klasnummer) and all sums, and stays off the paper that the code of Schoolwijs needs', async () => {
  const PDFLib = loadPdfLib(), { swPdfText, swDrawSchoolwijsBrand } = pdfHelpers(), MM = 72 / 25.4;
  const doc = await PDFLib.PDFDocument.create(), fonts = { regular: await doc.embedFont('Helvetica'), bold: await doc.embedFont('Helvetica-Bold') };
  for (const [id, exercise] of Object.entries(exercises)) for (const number of [27, null]) {
    const drawn = [], add = (x, y, w, h, text) => drawn.push({ left: x / MM, right: (x + w) / MM, top: 297 - (y + h) / MM, bottom: 297 - y / MM, text });
    const page = {
      drawText: (text, { x, y, size, font }) => add(x, y - size * 0.22, font.widthOfTextAtSize(text, size), size, text),
      drawRectangle: ({ x, y, width, height }) => add(x, y, width, height),
      drawLine: ({ start, end }) => add(start.x, start.y, end.x - start.x, 0),
    };
    const settings = allOf(id), options = { page, PDFLib, fonts, className: 'Derde leerjaar B', settings, rnd: seeded(3), pdfText: swPdfText, learner: { ...learner(), number } };
    const data = await exercise.print.sheet({
      ...options,
      drawName: async ({ x, y, width, size }) => add(x, y - size * 0.22, width, size, 'Noor'),
      drawBrand: ({ x, y, height }) => add(x, y, swDrawSchoolwijsBrand(doc.addPage(), PDFLib, { x, y, height }), height),
    });
    const { items } = CheckSheet.openSheet(exercise.print, settings, data), texts = drawn.flatMap(({ text }) => text ?? []);
    for (const { worksheet } of items) assert.ok(texts.includes(swPdfText(worksheet)), worksheet);
    assert.deepEqual(['Noor', 'Nummer:', '27'].map((text) => texts.includes(text)), [true, number != null, number != null]);
    for (const { left, right, top, bottom, text = 'a line' } of drawn) {
      const where = `${id}: ${text} at ${left.toFixed(1)}-${right.toFixed(1)}, ${top.toFixed(1)}-${bottom.toFixed(1)}`;
      assert.ok(left >= 10 && right <= 200 && top >= 10 && bottom <= 290, where);
      assert.ok(bottom < 262 || top > 281, where);
      for (const x of [14, 196]) for (const y of [14, 283]) assert.ok(right < x - 10 || left > x + 10 || bottom < y - 10 || top > y + 10, where);
    }
  }
});
