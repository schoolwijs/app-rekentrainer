import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE, tablesLabel } from './exercise.mjs';

const everyItem = function* () {
  for (let table = 1; table <= 10; table++) for (let factor = 1; factor <= 10; factor++) yield `${table}x${factor}`;
};

test('an item comes back from its id, with the table as skill and the product as answer', () => {
  assert.deepEqual(EXERCISE.itemFromId('7x3'), { id: '7x3', skill: 'tafel-7', a: 7, b: 3, correct: '21' });
});

test('an id that is not valid gives no item', () => {
  for (const id of ['', 'x', '11x3', '0x3', '7x11', '7x0', '7x', 'x3', 't2-7-3-0', '7 x 3']) {
    assert.equal(EXERCISE.itemFromId(id), null, id);
  }
});

test('makeItem uses only rnd, so the same numbers give the same items', () => {
  const sequence = (values) => { let i = 0; return () => values[i++ % values.length]; };
  assert.equal(EXERCISE.makeItem('tafel-7', 1, sequence([0.25])).id, '7x3');
  assert.equal(EXERCISE.makeItem('tafel-10', 1, sequence([0.99])).id, '10x10');
  assert.equal(EXERCISE.makeItem('tafel-1', 1, sequence([0])).id, '1x1');
});

test('every item is valid, its id has at most 64 characters and the sum is table × factor', () => {
  for (const id of everyItem()) {
    const item = EXERCISE.itemFromId(id);
    assert.ok(item, id);
    assert.equal(item.id, id);
    assert.ok(id.length <= 64);
    assert.equal(Number(item.correct), item.a * item.b);
    assert.equal(item.skill, `tafel-${item.a}`);
  }
});

test('wrongAnswer for the automatic test is a number that is never the answer', () => {
  for (const id of everyItem()) {
    const item = EXERCISE.itemFromId(id);
    assert.notEqual(EXERCISE.wrongAnswer(item), EXERCISE.correctAnswer(item), id);
    assert.equal(EXERCISE.assess(item, EXERCISE.wrongAnswer(item)).correct, false, id);
    assert.equal(EXERCISE.assess(item, EXERCISE.correctAnswer(item)).correct, true, id);
  }
});

test('the end text names the sums that went wrong, once each, or praises a perfect series', () => {
  assert.match(EXERCISE.endText({ wrongIds: ['7x3', '6x4', '7x3'] }), /Oefen deze nog eens: 7 × 3, 6 × 4\./);
  assert.match(EXERCISE.endText({ wrongIds: [] }), /Elke som in één keer goed!/);
});

test('endText names the tables that went wrong most, not ten sums, after a bad series', () => {
  const wrongIds = ['7x1', '7x2', '7x3', '6x4', '6x5', '8x6', '9x7'];
  const text = EXERCISE.endText({ wrongIds });
  assert.match(text, /Oefen vooral de tafel van 7, 6 en 8\./);
  assert.doesNotMatch(text, /×/);
});

test('the pill names the chosen tables, in order', () => {
  assert.equal(tablesLabel(['tafel-7']), 'Tafel van 7');
  assert.equal(tablesLabel(['tafel-10', 'tafel-2', 'tafel-5']), 'Tafels van 2, 5 en 10');
});

test('a wrong sum comes back once', () => {
  assert.deepEqual(EXERCISE.retry, { max: 1 });
});
