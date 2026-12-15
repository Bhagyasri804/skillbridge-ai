import test from 'node:test';
import assert from 'node:assert/strict';
import { candidateFilterError } from '../utils/recruiterValidation.js';
const valid = { search: '', skills: 'java,sql', career: 'ALL', minReadiness: '50', shortlistedOnly: 'false' };
test('candidate filters accept supported values', () => assert.equal(candidateFilterError(valid), null));
test('invalid filters cannot broaden candidate searches', () => {
  for (const change of [{ search: [] }, { skills: 'unknown' }, { career: 'unknown' }, { minReadiness: '101' }, { shortlistedOnly: 'yes' }]) assert.ok(candidateFilterError({ ...valid, ...change }));
});
