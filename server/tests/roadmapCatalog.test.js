import test from 'node:test';
import assert from 'node:assert/strict';
import { checkpointCareer } from '../utils/roadmapCatalog.js';
import { roadmapError } from '../utils/studentValidation.js';

test('checkpoints resolve to their owning career', () => {
  assert.equal(checkpointCareer('java-syntax-oop'), 'java-developer');
  assert.equal(checkpointCareer('missing'), null);
  assert.equal(roadmapError('java-syntax-oop', null), null);
  assert.ok(roadmapError('java-syntax-oop', 'frontend-developer'));
  assert.ok(roadmapError('fake-checkpoint', null));
});
