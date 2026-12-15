import test from 'node:test';
import assert from 'node:assert/strict';
import { boundedText, optionalScore } from '../utils/workflowValidation.js';
test('feedback text is bounded after trimming', () => {
  assert.equal(boundedText(' abc ', 3, 4), true);
  for (const value of [null, [], '  ', 'abcde']) assert.equal(boundedText(value, 3, 4), false);
});
test('score validation rejects coercion and out of range values', () => {
  for (const value of [true, [], {}, NaN, Infinity, ' ', '0x4', 6, -1]) assert.equal(optionalScore(value, 1, 5), false);
  for (const value of [null, undefined, '', 1, '4.5', 5]) assert.equal(optionalScore(value, 1, 5), true);
});
