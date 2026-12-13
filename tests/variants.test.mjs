import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  variant,
  classifyDivisionError,
  explainDivisionMistake,
  classifyPlusMinError,
  explainPlusMinMistake,
} from './exercise.mjs';

const seeded = (seed) => {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
};

// --- Deeltafels ---
test('deeltafels always generates divisions with an integer quotient in 1..10', () => {
  const div = variant('deeltafels');
  const rnd = seeded(1);
  for (const skill of div.skills) {
    const divisor = Number(skill.slice(10));
    for (let i = 0; i < 40; i++) {
      const item = div.makeItem(skill, 1, rnd, div.defaults);
      assert.equal(item.b, divisor);
      assert.equal(item.a % item.b, 0, item.id);
      const q = Number(item.correct);
      assert.ok(Number.isInteger(q) && q >= 1 && q <= 10, item.id);
      assert.equal(item.a / item.b, q);
      assert.equal(div.assess(item, div.correctAnswer(item)).correct, true);
      assert.equal(div.assess(item, div.wrongAnswer(item)).correct, false);
    }
  }
});

test('deeltafels itemFromId rejects non-integer divisions and invalid divisors', () => {
  const div = variant('deeltafels');
  assert.deepEqual(div.itemFromId('24:4'), { id: '24:4', skill: 'deeltafel-4', a: 24, b: 4, correct: '6' });
  for (const bad of ['', '7:2', '10:3', '0:4', '24:0', '44:4', '24:11', '24x4', '24 : 4']) {
    assert.equal(div.itemFromId(bad), null, bad);
  }
});

test('deeltafels classifies buurtafel and aftrekking and links explanation to multiplication', () => {
  assert.equal(classifyDivisionError(24, 4, 6), null);
  assert.equal(classifyDivisionError(24, 4, 7).type, 'buurtafel');
  assert.equal(classifyDivisionError(24, 4, 8).type, 'buurtafel'); // 24 : 3 = 8
  assert.equal(classifyDivisionError(24, 4, 20).type, 'aftrekking');
  assert.equal(classifyDivisionError(24, 4, 15).type, 'andere');

  const text = explainDivisionMistake(24, 4, 20, classifyDivisionError(24, 4, 20));
  assert.match(text, /24 − 4/);
  assert.match(text, /6 × 4 = 24/);
  assert.doesNotMatch(text, /<|\n/);
});

// --- Plus en min tot 20 (1ste leerjaar) ---
test('plus-en-min-tot-20 obeys each skill boundary and respects bewerking', () => {
  const pm20 = variant('plus-en-min-tot-20');
  const rnd = seeded(2);

  for (const bewerking of ['beide', 'plus', 'min']) {
    for (const skill of pm20.skills) {
      for (let i = 0; i < 40; i++) {
        const item = pm20.makeItem(skill, 1, rnd, { ...pm20.defaults, bewerking });
        assert.ok(item && item.id.length <= 64);
        assert.deepEqual(pm20.itemFromId(item.id), item);
        if (bewerking === 'plus') assert.equal(item.op, '+');
        if (bewerking === 'min') assert.equal(item.op, '-');
        const ans = Number(item.correct);
        assert.ok(Number.isInteger(ans) && ans >= 0 && ans <= 20, item.id);

        if (skill === 'tot-5') {
          if (item.op === '+') assert.ok(ans <= 5, item.id);
          else assert.ok(item.a <= 5 && ans >= 0, item.id);
        } else if (skill === 'tot-10') {
          if (item.op === '+') assert.ok(ans >= 6 && ans <= 10, item.id);
          else assert.ok(item.a >= 6 && item.a <= 10 && ans >= 1, item.id);
        } else if (skill === 'tot-20-zonder-brug') {
          if (item.op === '+') assert.ok(item.a >= 10 && ans <= 19 && (item.a % 10) + item.b <= 9, item.id);
          else assert.ok(item.a >= 11 && item.a <= 20 && (item.b === 10 || item.b <= item.a % 10), item.id);
        } else if (skill === 'tot-20-met-brug') {
          if (item.op === '+') assert.ok(item.a < 10 && item.b < 10 && ans > 10, item.id);
          else assert.ok(item.a > 10 && item.a < 20 && ans < 10, item.id);
        }
        assert.equal(pm20.assess(item, pm20.correctAnswer(item)).correct, true);
        assert.equal(pm20.assess(item, pm20.wrongAnswer(item)).correct, false);
      }
    }
  }
});

test('plus-en-min-tot-20 accepts 0 as answer for a − a and rejects empty input', () => {
  const pm20 = variant('plus-en-min-tot-20');
  const item = pm20.itemFromId('tot-5_4-4');
  assert.ok(item);
  assert.equal(pm20.assess(item, '0').correct, true);
  assert.equal(pm20.assess(item, '').correct, false);
  assert.equal(pm20.assess(item, '   ').correct, false);
});

test('plus-en-min-tot-20 classifies verkeerd-teken, een-ernaast and brugfout with split explanation', () => {
  const pm20 = variant('plus-en-min-tot-20');
  const addBridge = pm20.itemFromId('tot-20-met-brug_8+5');
  assert.equal(classifyPlusMinError(addBridge, 3, false).type, 'verkeerd-teken');
  assert.equal(classifyPlusMinError(addBridge, 12, false).type, 'een-ernaast');
  const bridgeErr = classifyPlusMinError(addBridge, 9, false);
  assert.equal(bridgeErr.type, 'brugfout');
  assert.match(explainPlusMinMistake(addBridge, 9, bridgeErr), /Splits 5 in 2 en 3: 8 \+ 2 = 10, en 10 \+ 3 = 13\./);

  const subBridge = pm20.itemFromId('tot-20-met-brug_14-6');
  const subErr = classifyPlusMinError(subBridge, 12, false);
  assert.equal(subErr.type, 'brugfout');
  assert.match(explainPlusMinMistake(subBridge, 12, subErr), /Splits 6 in 4 en 2: 14 − 4 = 10, en 10 − 2 = 8\./);
});

// --- Plus en min tot 100 (tientallen en tot 100) ---
test('plus-en-min-tot-100 obeys tientallen, zonder brug, brug-e and brug-te rules', () => {
  const pm100 = variant('plus-en-min-tot-100');
  const rnd = seeded(3);

  for (const bewerking of ['beide', 'plus', 'min']) {
    for (const skill of pm100.skills) {
      for (let i = 0; i < 40; i++) {
        const item = pm100.makeItem(skill, 1, rnd, { ...pm100.defaults, bewerking });
        assert.ok(item && item.id.length <= 64);
        assert.deepEqual(pm100.itemFromId(item.id), item);
        if (bewerking === 'plus') assert.equal(item.op, '+');
        if (bewerking === 'min') assert.equal(item.op, '-');
        const ans = Number(item.correct);
        assert.ok(Number.isInteger(ans) && ans >= 10 && ans <= 100, item.id);

        if (skill === 'tientallen') {
          assert.equal(item.a % 10, 0, item.id);
          assert.equal(item.b % 10, 0, item.id);
        } else if (skill === 'tot-100-zonder-brug') {
          if (item.op === '+') assert.ok((item.a % 10) + (item.b % 10) <= 9, item.id);
          else assert.ok((item.a % 10) >= (item.b % 10), item.id);
        } else if (skill === 'tot-100-brug-e') {
          assert.ok(item.b >= 1 && item.b <= 9, item.id);
          if (item.op === '+') assert.ok((item.a % 10) + item.b > 10, item.id);
          else assert.ok(item.a % 10 === 0 || item.b > item.a % 10, item.id);
        } else if (skill === 'tot-100-brug-te') {
          assert.ok(item.b >= 12 && item.b % 10 !== 0, item.id);
          if (item.op === '+') assert.ok((item.a % 10) + (item.b % 10) > 10, item.id);
          else assert.ok((item.b % 10) > (item.a % 10), item.id);
        }
        assert.equal(pm100.assess(item, pm100.correctAnswer(item)).correct, true);
        assert.equal(pm100.assess(item, pm100.wrongAnswer(item)).correct, false);
      }
    }
  }
});

test('plus-en-min-tot-100 classifies tientalfout and brugfout and explains by analogy or splitting', () => {
  const pm100 = variant('plus-en-min-tot-100');
  const tens = pm100.itemFromId('tientallen_30+40');
  assert.equal(classifyPlusMinError(tens, 80, true).type, 'tientalfout');
  assert.match(explainPlusMinMistake(tens, 20, classifyPlusMinError(tens, 20, true)), /Denk aan 3 \+ 4 = 7, dus 30 \+ 40 = 70\./);

  const brugTe = pm100.itemFromId('tot-100-brug-te_62-28');
  assert.equal(classifyPlusMinError(brugTe, 44, true).type, 'tientalfout');
  const brugErr = classifyPlusMinError(brugTe, 46, true);
  assert.equal(brugErr.type, 'brugfout');
  assert.match(explainPlusMinMistake(brugTe, 46, brugErr), /Splits 28 in 20 en 8: 62 − 20 = 42, en 42 − 8 = 34\./);
});
