import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE, variant, manifest, keys } from './exercise.mjs';

const EXPECTED_GOALS = {
  tafeltrainer: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`tafel-${i + 1}`, ['lo:l4-2-2-17']])),
  deeltafels: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`deeltafel-${i + 1}`, ['lo:l4-2-2-17']])),
  'plus-en-min-tot-20': {
    'tot-5': ['lo:l4-2-2-16'],
    'tot-10': ['lo:l4-2-2-16'],
    'tot-20-zonder-brug': ['lo:l4-2-2-16'],
    'tot-20-met-brug': ['lo:l4-2-2-16'],
  },
  'plus-en-min-tot-100': {
    tientallen: ['lo:l4-2-2-22'],
    'tot-100-zonder-brug': ['lo:l4-2-2-18'],
    'tot-100-brug-e': ['lo:l4-2-2-18'],
    'tot-100-brug-te': ['lo:l4-2-2-18'],
  },
  'tafels-tot-100': {
    'handige-factoren': ['so2:doorstroom-sc6-06-03', 'so2:dubbele-sc6-06-03'],
    'kwadraten-en-verschil': ['so2:doorstroom-sc6-06-03', 'so2:dubbele-sc6-06-03'],
    'producten-tot-50': ['so2:doorstroom-sc6-06-03', 'so2:dubbele-sc6-06-03'],
    'producten-tot-100': ['so2:doorstroom-sc6-06-03', 'so2:dubbele-sc6-06-03'],
  },
};

test('the bundle declares the 5 expected variants with tafeltrainer first', () => {
  assert.equal(manifest.schemaVersion, 2);
  const manifestIds = manifest.variants.map((v) => v.id);
  const codeIds = Object.keys(EXERCISE.variants);
  assert.deepEqual(codeIds, manifestIds);
  assert.equal(manifestIds[0], 'tafeltrainer');
});

test('the 4 primary-school variants promise Schoolwijs to print and to mark (nakijken), and tafels-tot-100 does not', () => {
  const printable = ['tafeltrainer', 'deeltafels', 'plus-en-min-tot-20', 'plus-en-min-tot-100'];
  assert.deepEqual(manifest.variants.filter(({ requests }) => requests).map(({ id }) => id), printable);
  for (const { id, requests, settings } of manifest.variants) {
    const { print, marking } = variant(id);
    if (!requests) { assert.deepEqual([print, marking], [null, null], id); continue; }
    assert.deepEqual([print.makeItems, print.sheet, marking].map((f) => typeof f), ['function', 'function', 'function'], id);
    assert.deepEqual(requests, ['print', 'marking'], id);
    // What changes nothing on paper: how many questions, and the voice.
    assert.deepEqual(Object.keys(settings).filter((key) => settings[key].onPaper === false), ['aantal', 'voorlezen'], id);
  }
});

test('the skills of each variant match the manifest, each with its curriculum goal', () => {
  for (const mv of manifest.variants) {
    const cv = variant(mv.id);
    assert.deepEqual(cv.skills, Object.keys(mv.skills), mv.id);
    for (const skill of cv.skills) {
      assert.deepEqual(mv.skills[skill].goals, EXPECTED_GOALS[mv.id][skill], `${mv.id}:${skill}`);
    }
  }
});

test('the keys block of the code is the exact union of all variants in the manifest', () => {
  const union = (field) => [...new Set(manifest.variants.flatMap((v) => Object.keys(v[field] ?? {})))];
  assert.deepEqual(keys.skills, union('skills'));
  assert.deepEqual(keys.errorTypes, union('errorTypes'));
  assert.deepEqual(keys.milestones, union('milestones'));
  assert.deepEqual(keys.settings, union('settings'));
});

test('the milestones, choices and defaults of each variant match the manifest', () => {
  for (const mv of manifest.variants) {
    const cv = variant(mv.id);
    assert.deepEqual(cv.milestones.map((m) => m.id), Object.keys(mv.milestones), mv.id);
    for (const choice of cv.choices) {
      assert.deepEqual(
        choice.options.map((o) => o.value),
        mv.settings[choice.setting].options.map((o) => o.value),
        `${mv.id}:${choice.setting}`,
      );
      assert.deepEqual(cv.defaults[choice.setting], mv.settings[choice.setting].default, `${mv.id}:default:${choice.setting}`);
    }
    assert.equal(cv.defaults.aantal, mv.settings.aantal.default, mv.id);
  }
});

test('every error type that a wrong answer can give is declared for its variant', () => {
  const seeded = (seed) => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; };
  for (const mv of manifest.variants) {
    const cv = variant(mv.id);
    const allowed = Object.keys(mv.errorTypes);
    const rnd = seeded(42);
    for (const skill of cv.skills) {
      for (let i = 0; i < 20; i++) {
        const item = cv.makeItem(skill, 1, rnd, cv.defaults);
        const expected = Number(item.correct);
        const probes = [0, expected - 10, expected - 1, expected + 1, expected + 10, item.a + item.b, Math.abs(item.a - item.b), Number([...String(expected)].reverse().join('')), 999];
        for (const r of probes) {
          if (r < 0 || r === expected || !Number.isFinite(r)) continue;
          const verdict = cv.assess(item, String(r));
          assert.equal(verdict.correct, false, `${mv.id}:${item.id}:${r}`);
          assert.ok(allowed.includes(verdict.errorType), `${mv.id}:${item.id}:${r} -> ${verdict.errorType}`);
          assert.ok(keys.errorTypes.includes(verdict.errorType), `${mv.id}:${item.id}:${r} -> ${verdict.errorType}`);
        }
      }
    }
  }
});
