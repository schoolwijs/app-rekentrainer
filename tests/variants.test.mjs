import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  variant,
  classifyDivisionError,
  explainDivisionMistake,
  classifyPlusMinError,
  explainPlusMinMistake,
  bigMulStrategy,
  classifyBigMulError,
  explainBigMulMistake,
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
          if (item.op === '+') assert.ok(item.a >= 10 && ans <= 20 && (item.a % 10) + item.b <= 10, item.id);
          else assert.ok(item.a >= 11 && item.a <= 20 && (item.a === 20 || item.b === 10 || item.b <= item.a % 10), item.id);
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
          if (item.op === '+') assert.ok((item.a % 10) + (item.b % 10) <= 10, item.id);
          else assert.ok((item.a % 10) >= (item.b % 10), item.id);
        } else if (skill === 'tot-100-brug-e') {
          assert.ok(item.b >= 1 && item.b <= 9, item.id);
          if (item.op === '+') assert.ok((item.a % 10) + item.b > 10, item.id);
          else assert.ok(item.a % 10 === 0 || item.b > item.a % 10, item.id);
        } else if (skill === 'tot-100-brug-te') {
          assert.ok(item.b >= 11 && item.b % 10 !== 0, item.id);
          if (item.op === '+') assert.ok((item.a % 10) + (item.b % 10) > 10, item.id);
          else assert.ok((item.b % 10) > (item.a % 10), item.id); // also from a ten (tiental): 60 − 24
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
  assert.equal(classifyPlusMinError(brugTe, 24, true).type, 'tientalfout');
  assert.equal(classifyPlusMinError(brugTe, 44, true).type, 'brugfout');
  const brugErr = classifyPlusMinError(brugTe, 46, true);
  assert.equal(brugErr.type, 'brugfout');
  assert.match(explainPlusMinMistake(brugTe, 46, brugErr), /Splits 28 in 20 en 8: 62 − 20 = 42, en 42 − 8 = 34\./);
});

// --- Tafels tot 100 (2de/3de graad SO) ---
test('tafels-tot-100 generates valid products up to 99 × 99 across all 4 strategy skills', () => {
  const big = variant('tafels-tot-100');
  const rnd = seeded(4);
  for (const skill of big.skills) {
    for (let i = 0; i < 40; i++) {
      const item = big.makeItem(skill, 1, rnd, big.defaults);
      assert.ok(item && item.id.length <= 64);
      assert.deepEqual(big.itemFromId(item.id), item);
      assert.ok(item.a >= 11 && item.a <= 99, item.id);
      assert.ok(item.b >= 11 && item.b <= 99, item.id);
      assert.equal(Number(item.correct), item.a * item.b);
      assert.ok(item.correct.length <= 4, item.id);
      assert.ok(item.strategy?.hint && item.strategy?.full, item.id);
      assert.equal(big.assess(item, big.correctAnswer(item)).correct, true);
      assert.equal(big.assess(item, big.wrongAnswer(item)).correct, false);
    }
  }
});

test('tafels-tot-100 supports 99 × 53, difference of squares, and squares with clear strategies', () => {
  const big = variant('tafels-tot-100');
  const item99 = big.itemFromId('handige-factoren_99x53');
  assert.ok(item99);
  assert.equal(item99.correct, '5247');
  assert.match(item99.strategy.hint, /100 − 1/);
  assert.match(item99.strategy.full, /5300 − 53 = 5247/);

  const diffSq = big.itemFromId('kwadraten-en-verschil_48x52');
  assert.ok(diffSq);
  assert.equal(diffSq.correct, '2496');
  assert.match(diffSq.strategy.hint, /50² − 2²/);

  const sq = big.itemFromId('kwadraten-en-verschil_45x45');
  assert.ok(sq);
  assert.equal(sq.correct, '2025');

  assert.equal(bigMulStrategy(25, 48).full, '25 × 48 = 100 × 12 = 1200');
  assert.equal(big.itemFromId('handige-factoren_3x4'), null);
  assert.equal(big.itemFromId('onbekend_99x53'), null);
});

test('tafels-tot-100 classifies tekenfout, grootteorde, eenhedenfout and overdrachtsfout', () => {
  const big = variant('tafels-tot-100');
  const item99 = big.itemFromId('handige-factoren_99x53'); // 5247, wrongSign 5353
  assert.equal(classifyBigMulError(item99, 5247), null);
  assert.equal(classifyBigMulError(item99, 5353).type, 'tekenfout');
  assert.equal(classifyBigMulError(item99, 524).type, 'grootteorde');
  assert.equal(classifyBigMulError(item99, 5248).type, 'eenhedenfout');
  assert.equal(classifyBigMulError(item99, 5147).type, 'overdrachtsfout');

  const signText = explainBigMulMistake(item99, 5353, classifyBigMulError(item99, 5353));
  assert.match(signText, /5300 − 53 = 5247/);
  const unitText = explainBigMulMistake(item99, 5248, classifyBigMulError(item99, 5248));
  assert.match(unitText, /9 × 3 eindigt op 7/);
});

// --- The way to the answer ---
const VARIANTS = ['tafeltrainer', 'deeltafels', 'plus-en-min-tot-20', 'plus-en-min-tot-100', 'tafels-tot-100'].map(variant);
const explained = (id, response) => {
  const v = VARIANTS.find((x) => x.itemFromId(id));
  return v.assess(v.itemFromId(id), String(response));
};

test('a sum that makes a ten (tiental) comes without a bridge (brug)', () => {
  const made = (name, skill, n = 400) => { const v = variant(name), rnd = seeded(9); return Array.from({ length: n }, () => v.makeItem(skill, 1, rnd, { ...v.defaults, bewerking: 'beide' })); };
  const small = made('plus-en-min-tot-20', 'tot-20-zonder-brug');
  assert.ok(small.some((i) => i.op === '+' && i.a + i.b === 20) && small.some((i) => i.a === 20 && i.op === '-'));
  const large = made('plus-en-min-tot-100', 'tot-100-zonder-brug');
  assert.ok(large.some((i) => i.op === '+' && (i.a + i.b) % 10 === 0 && i.b < 10) && large.some((i) => i.op === '+' && (i.a + i.b) % 10 === 0 && i.b > 10));
  assert.ok(made('plus-en-min-tot-100', 'tot-100-brug-te').some((i) => i.op === '-' && i.a % 10 === 0));
});

test('each step of an explanation is a sum that is right', () => {
  const value = { '+': (a, b) => a + b, '−': (a, b) => a - b, '×': (a, b) => a * b, ':': (a, b) => a / b };
  for (const name of ['plus-en-min-tot-20', 'plus-en-min-tot-100']) {
    const v = variant(name), rnd = seeded(5);
    for (const skill of v.skills) for (let i = 0; i < 200; i++) {
      const item = v.makeItem(skill, 1, rnd, { ...v.defaults, bewerking: 'beide' });
      const { say } = v.assess(item, v.wrongAnswer(item));
      for (const [text, a, op, b, result] of say.matchAll(/(\d+) ([+−]) (\d+) = (\d+)/g)) assert.equal(value[op](Number(a), Number(b)), Number(result), `${item.id}: ${text}`);
      assert.ok(say.includes(`= ${item.correct}`), say);
    }
  }
});

test('one beside the answer (een-ernaast) also shows the bridge (brug)', () => {
  assert.match(explained('tot-20-met-brug_8+5', 12).say, /er maar één naast\. Splits 5 in 2 en 3/);
  assert.match(explained('tot-100-brug-te_36+17', 52).say, /Splits 17 in 10 en 7: 36 \+ 10 = 46, en 46 \+ 7 = 53\./);
});

test('a forgotten bridge (brug) is not called a wrong ten', () => {
  assert.equal(explained('tot-100-brug-te_36+17', 43).errorType, 'brugfout');
  assert.match(explained('tot-100-zonder-brug_42+35', 67).say, /precies één tiental te weinig/);
});

test('sums to 20 show one dot for each number, and a cross for each dot that goes away', () => {
  const count = (id, wrong, part) => explained(id, wrong).explanation.split(part).length - 1;
  assert.equal(count('tot-20-met-brug_8+5', 12, 'tt-dot'), 14); // with .tt-dots
  assert.equal(count('tot-20-met-brug_8+5', 12, 'is-more'), 5);
  assert.equal(count('tot-20-met-brug_14-6', 9, 'tt-cross'), 6);
});

test('sums to 100 show the second number on two legs, with two steps', () => {
  const { explanation } = explained('tot-100-brug-te_62-28', 46);
  assert.match(explanation, /class="tt-legs".*>20<.*>8</);
  assert.match(explanation, /<span>62 − 20 = 42<\/span><span>42 − 8 = 34<\/span>/);
});

test('the first sum with a bridge (brug) has a worked example (voorbeeld)', () => {
  const v = variant('plus-en-min-tot-100');
  assert.match(v.example('tot-100-brug-te').html, /Splits 17 in 10 en 7\. Tel er eerst het tiental bij\. Doe dan de rest erbij\./);
  assert.match(v.example('tot-100-brug-e').html, /Splits 7 in 2 en 5\. Zo maak je eerst 60\./);
  assert.equal(v.example('tientallen'), null);
  assert.equal(variant('plus-en-min-tot-20').example('tot-5'), null);
});

test('a division mistake (deelfout) says which product gives the number', () => {
  assert.match(explained('56:7', 9).explanation, /56 : 7 = 8, want 8 × 7 = 56\. Jij gaf 9, maar 9 × 7 = 63\./);
});

test('an estimate (schatting) stays close to the answer', () => {
  assert.match(explained('handige-factoren_99x15', 3000).explanation, /99 × 15 ligt rond 100 × 15 = 1500\./);
  assert.match(explained('handige-factoren_21x19', 9).explanation, /20 × 19 \+ 19/);
});

test('the end text gives no praise when the teacher (leerkracht) showed every answer', () => {
  for (const v of VARIANTS) assert.equal(v.endText({ wrongIds: [], answered: 0 }), '');
});

describe('the worked example (voorbeeld) of a sum with a bridge (brug)', () => {
  const example = (id, skill, settings, mode = 'learner') => {
    const { context } = globalThis.sw;
    globalThis.sw.context = { mode };
    try { return variant(id).example(skill, 1, settings); } finally { globalThis.sw.context = context; }
  };
  const BRIDGES = [['plus-en-min-tot-20', 'tot-20-met-brug'], ['plus-en-min-tot-100', 'tot-100-brug-e'], ['plus-en-min-tot-100', 'tot-100-brug-te']];

  for (const [id, skill] of BRIDGES) {
    test(`${skill} shows a minus sum to who practises only minus`, () => {
      assert.match(example(id, skill, { bewerking: 'min' }).item, /_\d+-\d+$/);
      assert.match(example(id, skill, { bewerking: 'min' }).html, /eraf/);
      assert.match(example(id, skill, { bewerking: 'beide' }).item, /_\d+\+\d+$/);
      assert.match(example(id, skill, { bewerking: 'plus' }).item, /_\d+\+\d+$/);
    });

    // The teacher side opens from the first question. An example would come before it.
    test(`${skill} has no example on the teacher side (leerkrachtkant)`, () => {
      assert.equal(example(id, skill, { bewerking: 'beide' }, 'teacher'), null);
    });
  }
});
