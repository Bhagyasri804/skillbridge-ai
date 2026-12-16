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

test('invalid skill records cannot inflate either scoring engine', () => {
  const valid = [{id:'java',level:'advanced'}];
  const noisy = [...valid, null, {id:'unknown',level:'advanced'}, {id:'sql',level:'constructor'}];
  for (const engine of [browser, server]) {
    assert.equal(engine.calculateJobReadinessScore(noisy), engine.calculateJobReadinessScore(valid));
    assert.deepEqual(engine.calculateRecommendations(null).map(r => r.matchPercentage), [0,0,0,0,0,0]);
    assert.equal(engine.calculateRecommendations([{skill_id:'java',level:'advanced'}])[0].matchPercentage, engine.calculateRecommendations(valid)[0].matchPercentage);
  }
  assert.equal(server.calculateSkillFilterMatch(valid, ['java','java','sql']), 50);
});
