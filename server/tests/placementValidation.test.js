import test from 'node:test';
import assert from 'node:assert/strict';
import { placementRecordError, normalizedScore, placementFilterError } from '../utils/placementValidation.js';
test('placement forms preserve zero and null scores', () => {
  const valid = { trainingRequired: false, aptitudeScore: '0', mockInterviewScore: '', remarks: '' };
  assert.equal(placementRecordError(valid), null);
  assert.equal(normalizedScore('0'), 0);
  assert.equal(normalizedScore(''), null);
  for (const change of [{ trainingRequired: 'false' }, { aptitudeScore: -1 }, { mockInterviewScore: 101 }, { remarks: {} }]) assert.ok(placementRecordError({ ...valid, ...change }));
});
test('placement report rejects invalid filters', () => {
  const valid = { departmentId: 'ALL', status: 'PLACED', search: '', readinessRange: 'HIGH', trainingRequired: 'NO' };
  assert.equal(placementFilterError(valid), null);
  assert.ok(placementFilterError({ ...valid, search: [] }));
  assert.ok(placementFilterError({ ...valid, readinessRange: 'OTHER' }));
});
