import test from 'node:test';
import assert from 'node:assert/strict';
import * as browser from './recommendationEngine.js';
import * as server from '../../server/utils/careerEngine.js';

for (const engine of [browser, server]) {
  test('alternate languages satisfy only the backend language requirement', () => {
    const result = engine.calculateRecommendations([{ id: 'java', level: 'advanced' }]).find(r => r.id === 'backend-developer');
    assert.deepEqual(result.missingRequired, ['sql', 'problem_solving']);
    assert.equal(result.matchedRequiredCount, 1);
    assert.equal(result.matchPercentage, 25);
  });
  test('repeated skills cannot inflate readiness', () => {
    const skills = [{ id: 'java', level: 'advanced' }];
    assert.equal(engine.calculateJobReadinessScore([...skills, ...skills], -5), engine.calculateJobReadinessScore(skills, 0));
  });
}
