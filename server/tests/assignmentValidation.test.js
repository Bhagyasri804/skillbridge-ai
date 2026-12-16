import test from 'node:test';
import assert from 'node:assert/strict';
import { assignmentError } from '../utils/assignmentValidation.js';

test('assignment requires distinct valid IDs and bounded notes', () => {
  const valid = { mentorId: 'mentor', studentId: 'student' };
  assert.equal(assignmentError(valid), null);
  for (const changes of [{ mentorId: [] }, { studentId: ' ' }, { studentId: 'mentor' }, { notes: {} }, { notes: 'a'.repeat(4001) }]) assert.ok(assignmentError({ ...valid, ...changes }));
});
