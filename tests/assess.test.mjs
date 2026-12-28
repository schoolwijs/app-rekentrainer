import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE } from './exercise.mjs';

const item = (id) => EXERCISE.itemFromId(id);

test('a correct answer is correct, also with spaces around it', () => {
  assert.equal(EXERCISE.assess(item('7x3'), '21').correct, true);
  assert.equal(EXERCISE.assess(item('7x3'), ' 21 ').correct, true);
});

test('a correct answer is praised and waits for Volgende', () => {
  const verdict = EXERCISE.assess(item('7x3'), '21');
  assert.equal(verdict.title, 'Helemaal goed!');
  assert.equal(verdict.read, true);
});

test('a wrong answer has an error type and an explanation at once, without a tip', () => {
  const verdict = EXERCISE.assess(item('7x3'), '24');
  assert.equal(verdict.correct, false);
  assert.equal(verdict.errorType, 'buurtafel');
  assert.match(verdict.explanation, /uit de tafel van 8/);
  assert.equal(verdict.hint, undefined);
});

test('something that is no number is a wrong answer of type andere', () => {
  for (const response of ['', 'abc', '2,5']) {
    const verdict = EXERCISE.assess(item('7x3'), response);
    assert.equal(verdict.correct, false, response);
    assert.equal(verdict.errorType, 'andere', response);
  }
});
