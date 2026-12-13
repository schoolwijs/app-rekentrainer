import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { variant } from './exercise.mjs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const pdfLibSource = readFileSync(new URL('../app/vendor/pdf-lib.min.js', import.meta.url), 'utf8');

const seeded = (seed) => {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

function loadPdfHelpers() {
  const m = html.match(/\/\* >>> PRINT-PDF \*\/([\s\S]*?)\/\* <<< PRINT-PDF \*\//);
  assert.ok(m, 'PRINT-PDF helpers missing from app/index.html');
  return new Function(`${m[1]}\nreturn { SW_CARD_PRESETS, SW_WORKSHEET_PRESETS, swCardCellRect, swBuildCardsPdf, swBuildWorksheetPdf };`)();
}

function loadPdfLib() {
  const host = {};
  new Function('window', 'self', 'globalThis', pdfLibSource).call(host, host, host, host);
  assert.ok(host.PDFLib?.PDFDocument, 'app/vendor/pdf-lib.min.js did not expose PDFLib');
  return host.PDFLib;
}

function evalCard(item) {
  const m = /^(\d+)\s*([×:+\u2212-])\s*(\d+)\s*=\s*\.$/.exec(item.front);
  assert.ok(m, `unexpected front format: ${item.front}`);
  const a = Number(m[1]), op = m[2], b = Number(m[3]);
  const expected = op === '×' ? a * b : op === ':' ? a / b : op === '+' ? a + b : a - b;
  assert.equal(Number(item.back), expected, `${item.front} expected ${expected}, got ${item.back}`);
  assert.equal(item.worksheet, item.front.replace(/\s*\.$/, ''));
  return { a, op, b, expected };
}

test('tafeltrainer generates balanced, exact-count drill cards and handles small pools without adjacent repeats', () => {
  const v = variant('tafeltrainer');
  const items = v.print.makeItems({ skills: ['tafel-2', 'tafel-3', 'tafel-4', 'tafel-5'] }, { count: 40, kind: 'cards', rnd: seeded(1) });
  assert.equal(items.length, 40);
  const byTable = new Map();
  const keys = new Set();
  for (const it of items) {
    const { a } = evalCard(it);
    assert.ok([2, 3, 4, 5].includes(a));
    byTable.set(a, (byTable.get(a) ?? 0) + 1);
    keys.add(it.key);
  }
  assert.equal(keys.size, 40, 'all 40 cards should be unique for 4 tables');
  for (const t of [2, 3, 4, 5]) assert.equal(byTable.get(t), 10);

  // Single table (10 unique sums) filling a full 5x9 grid (45 cards)
  const single = v.print.makeItems({ skills: ['tafel-7'] }, { count: 45, kind: 'cards', rnd: seeded(7) });
  assert.equal(single.length, 45);
  for (let i = 0; i < single.length; i++) {
    const { a } = evalCard(single[i]);
    assert.equal(a, 7);
    if (i > 0) assert.notEqual(single[i].key, single[i - 1].key, 'no adjacent duplicates');
  }
});

test('deeltafels generates exact integer division cards for selected tables', () => {
  const v = variant('deeltafels');
  const items = v.print.makeItems({ skills: ['deeltafel-4', 'deeltafel-6', 'deeltafel-8'] }, { count: 30, kind: 'cards', rnd: seeded(2) });
  assert.equal(items.length, 30);
  const keys = new Set();
  for (const it of items) {
    const { a, op, b, expected } = evalCard(it);
    assert.equal(op, ':');
    assert.ok([4, 6, 8].includes(b));
    assert.equal(a % b, 0);
    assert.ok(expected >= 1 && expected <= 10);
    keys.add(it.key);
  }
  assert.equal(keys.size, 30);
});

test('plus-en-min-tot-20 and plus-en-min-tot-100 respect bewerking and skill selection', () => {
  for (const id of ['plus-en-min-tot-20', 'plus-en-min-tot-100']) {
    const v = variant(id);
    const plusOnly = v.print.makeItems({ skills: v.defaults.skills, bewerking: 'plus' }, { count: 32, kind: 'cards', rnd: seeded(3) });
    assert.equal(plusOnly.length, 32);
    for (const it of plusOnly) assert.equal(evalCard(it).op, '+');

    const minOnly = v.print.makeItems({ skills: v.defaults.skills, bewerking: 'min' }, { count: 32, kind: 'cards', rnd: seeded(4) });
    assert.equal(minOnly.length, 32);
    for (const it of minOnly) assert.equal(evalCard(it).op, '−');

    const both = v.print.makeItems({ skills: v.skills, bewerking: 'beide' }, { count: 45, kind: 'worksheet', rnd: seeded(5) });
    assert.equal(both.length, 45);
    const ops = new Set(both.map((it) => evalCard(it).op));
    assert.deepEqual(ops, new Set(['+', '−']));
  }
});

test('end-to-end PDF generation produces valid duplex cards and worksheets with vendor pdf-lib', async () => {
  const { swBuildCardsPdf, swBuildWorksheetPdf } = loadPdfHelpers();
  const PDFLib = loadPdfLib();

  const tafels = variant('tafeltrainer');
  const cardItems = tafels.print.makeItems(tafels.defaults, { count: 45, kind: 'cards', rnd: seeded(11) });
  const cardBytes = await swBuildCardsPdf(PDFLib, {
    title: 'Tafeltrainer',
    subtitle: tafels.print.describe(tafels.defaults),
    presetId: '5x9',
    items: cardItems,
  });
  assert.equal(new TextDecoder().decode(cardBytes.slice(0, 5)), '%PDF-');
  assert.equal((await PDFLib.PDFDocument.load(cardBytes)).getPageCount(), 2);

  const pm20 = variant('plus-en-min-tot-20');
  const wsItems = pm20.print.makeItems({ skills: ['tot-10', 'tot-20-met-brug'], bewerking: 'beide' }, { count: 30, kind: 'worksheet', rnd: seeded(12) });
  const wsBytes = await swBuildWorksheetPdf(PDFLib, {
    title: 'Plus en min tot 20',
    subtitle: pm20.print.describe({ skills: ['tot-10', 'tot-20-met-brug'], bewerking: 'beide' }),
    presetId: '2x15',
    items: wsItems,
    includeKey: true,
  });
  assert.equal(new TextDecoder().decode(wsBytes.slice(0, 5)), '%PDF-');
  assert.equal((await PDFLib.PDFDocument.load(wsBytes)).getPageCount(), 2);
});
