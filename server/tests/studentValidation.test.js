import test from 'node:test';
import assert from 'node:assert/strict';
import { profileError, assessmentError, roadmapError } from '../utils/studentValidation.js';

test('profile rejects ambiguous consent and invalid years', () => {
  assert.ok(profileError({ shareWithRecruiters: 'false' }));
  assert.ok(profileError({ graduationYear: 'soon' }));
  assert.ok(profileError({ bio: 'x'.repeat(2001) }));
  assert.equal(profileError({ graduationYear: '2027', shareWithRecruiters: false }), null);
});
test('assessment rejects duplicate and unknown skills', () => {
  const skill = { id: 'java', level: 'beginner' };
  assert.equal(assessmentError([skill]), null);
  assert.ok(assessmentError([skill, skill]));
  assert.ok(assessmentError([{ id: 'unknown', level: 'advanced' }]));
  assert.ok(assessmentError([{ ...skill, level: 'expert' }]));
  assert.equal(assessmentError([]), null);
});
test('roadmap validates identifier and career', () => {
  assert.equal(roadmapError('fe-html-semantics', 'frontend-developer'), null);
  assert.ok(roadmapError('../bad', null));
  assert.ok(roadmapError('item', 'unknown'));
});
