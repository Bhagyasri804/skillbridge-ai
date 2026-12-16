import test from 'node:test';
import assert from 'node:assert/strict';
import { aiService } from './aiService.js';
test('advice transparently describes local estimates and proposes relevant skills', async () => {
  const result = await aiService.generateCareerAdvice([], 'frontend-developer');
  assert.match(result.model, /local/);
  assert.match(result.summary, /not a hiring probability/);
  assert.ok(result.actionPlan.some(action => action.includes('Practice')));
  assert.ok(Number.isFinite(Date.parse(result.timestamp)));
});
