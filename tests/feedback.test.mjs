import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyError, explainMistake } from './exercise.mjs';

const explain = (a, b, response) => explainMistake(a, b, response, classifyError(a, b, response));

test('an answer from the next table (buurtafel) names the sum and its table', () => {
  assert.equal(explain(7, 3, 28), 'Bijna! 7 × 3 = 21. Jij gaf 28. Dat is 7 × 4, uit de tafel van 4.');
});

test('an answer from the same table says one step too far or too early', () => {
  assert.match(explain(7, 3, 24), /8 × 3, één stapje te ver in de tafel van 3/);
  assert.match(explain(7, 3, 18), /6 × 3, één stapje te vroeg in de tafel van 3/);
});

test('optelling points at the sign', () => {
  assert.equal(explain(7, 3, 10), 'Kijk goed naar het teken! Jij gaf 10, dat is 7 + 3. Maar 7 × 3 = 21.');
});

test('omgewisseld says that the digits are swapped', () => {
  assert.match(explain(4, 3, 21), /de cijfers staan omgewisseld/);
});

test('any other mistake names the answer, counts in jumps of the table, and handles 1 ×', () => {
  assert.match(explain(3, 7, 25), /Jij gaf 25\. 3 × 7 = 21\. Tel maar mee in sprongen van 7: 7, 14, 21\./);
  assert.match(explain(1, 6, 0), /1 × 6 = 6: één keer 6 is gewoon 6\./);
});

test('the explanation is one paragraph without markup', () => {
  for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) for (let response = 0; response <= 120; response++) {
    if (response !== a * b) assert.doesNotMatch(explain(a, b, response), /<|\n/, `${a} × ${b}, answer ${response}`);
  }
});
