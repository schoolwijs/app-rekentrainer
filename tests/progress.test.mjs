// The progress of the series in the app, next to the bar of the player (speler).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { progressHtml } from './exercise.mjs';

test('counts the questions for a guest (gast) and without Schoolwijs', () => {
  for (const mode of ['guest', 'standalone']) {
    const html = progressHtml([8, 10], mode);
    assert.match(html, /Vraag 8 van 10/);
    assert.match(html, /width:70%/);
  }
});

test('shows no second counter under the bar of the player', () => {
  for (const mode of ['learner', 'preview', 'classroom']) assert.doesNotMatch(progressHtml([8, 10], mode), /8|10|tt-bar/);
});
