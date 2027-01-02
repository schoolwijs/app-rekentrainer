// The tip (tip) that a learner (leerling) can ask before the answer, for each sum of each variant.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE, variant } from './exercise.mjs';

const tip = (id, sum) => variant(id).hintBefore(variant(id).itemFromId(sum));
const same = (id, tips) => assert.deepEqual(Object.fromEntries(Object.keys(tips).map((sum) => [sum, tip(id, sum)])), tips);

test('a table (tafel) begins from a table that the learner knows', () => {
  same('tafeltrainer', {
    '7x1': 'Er is maar één groepje van 7.', '7x2': 'Dat is 7 + 7.', '7x3': '2 × 7 = 14. Doe er nog 7 bij.', '7x4': '2 × 7 = 14. Neem dat twee keer.', '7x5': '10 × 7 = 70. Neem de helft.',
    '7x6': '5 × 7 = 35. Doe er nog 7 bij.', '7x7': '5 × 7 = 35. Doe er nog 2 × 7 bij.', '7x8': '10 × 7 = 70. Doe er 2 × 7 af.', '7x9': '10 × 7 = 70. Doe er 7 af.', '7x10': 'Zet een nul achter 7.',
  });
});

test('a division table (deeltafel) asks the multiplication, and gives 5 × only when the answer is above it', () => {
  same('deeltafels', { '35:7': 'Hoeveel keer 7 is 35? Denk aan de tafel van 7.', '42:7': 'Hoeveel keer 7 is 42? 5 × 7 is al 35.' });
});

test('plus and minus begin with the first step', () => {
  same('plus-en-min-tot-20', {
    'tot-5_1+3': 'Begin bij 3 en tel er 1 bij.', 'tot-10_9-2': 'Begin bij 9 en tel er 2 af.', 'tot-20-zonder-brug_13+4': 'Begin met 3 + 4. Daarna komt er 10 bij.',
    'tot-20-zonder-brug_20-3': 'Begin met 10 − 3. Daarna komt er 10 bij.', 'tot-20-met-brug_8+5': 'Splits 5 in 2 en 3. Begin met 8 + 2.', 'tot-20-met-brug_13-5': 'Splits 5 in 3 en 2. Begin met 13 − 3.',
  });
  same('plus-en-min-tot-100', {
    'tientallen_30+40': 'Denk aan 3 + 4.', 'tot-100-zonder-brug_34+5': 'Begin met 4 + 5.', 'tot-100-zonder-brug_34+20': 'Begin met 30 + 20.', 'tot-100-zonder-brug_34+23': 'Splits 23 in 20 en 3. Begin met 34 + 20.',
    'tot-100-brug-e_50-7': 'Begin met 10 − 7.', 'tot-100-brug-e_58+7': 'Splits 7 in 2 en 5. Begin met 58 + 2.', 'tot-100-brug-te_52-17': 'Splits 17 in 10 en 7. Begin met 52 − 10.',
  });
});

test('each sum has a tip that does not give the answer', () => {
  for (const id of Object.keys(EXERCISE.variants)) {
    const v = variant(id);
    for (const skill of v.skills) for (const bewerking of ['plus', 'min']) for (let i = 0; i < 300; i++) {
      const item = v.makeItem(skill, 1, Math.random, { ...v.defaults, bewerking }), text = v.hintBefore(item);
      assert.ok(text, `${item.id} has a tip`);
      const answer = id === 'deeltafels' ? `${item.correct} × ${item.b} ` : `= ${item.correct}.`;
      assert.ok(!text.includes(answer), `${item.id}: ${text}`);
    }
  }
});
