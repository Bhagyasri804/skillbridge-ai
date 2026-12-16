import test from 'node:test';
import assert from 'node:assert/strict';
import { feedbackFilterError, FEEDBACK_STATUSES } from '../utils/mentorFeedback.js';

test('feedback filters reject repeated values and unknown statuses', () => {
  for (const status of ['ALL', ...FEEDBACK_STATUSES]) assert.equal(feedbackFilterError({ studentId: 'ALL', reviewStatus: status }), null);
  for (const value of [{ studentId: ['a', 'b'], reviewStatus: 'ALL' }, { studentId: 'ALL', reviewStatus: 'unknown' }, { studentId: '', reviewStatus: 'ALL' }]) assert.ok(feedbackFilterError(value));
});
