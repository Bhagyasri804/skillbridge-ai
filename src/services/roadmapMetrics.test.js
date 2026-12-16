import test from 'node:test';
import assert from 'node:assert/strict';
import { roadmapMetrics } from './roadmapMetrics.js';
import { LEARNING_ROADMAPS } from '../data/roadmapsData.js';
test('counts only unique checkpoints belonging to the selected career', () => {
  const id = 'frontend-developer';
  const items = LEARNING_ROADMAPS[id].phases.flatMap(p => p.items);
  const result = roadmapMetrics(id, [items[0].id, {item_id:items[0].id}, 'java-syntax-oop']);
  assert.equal(result.completedCount, 1);
  assert.equal(result.totalCount, items.length);
  assert.equal(roadmapMetrics(id, items.map(i => i.id)).completionPct, 100);
  assert.equal(roadmapMetrics('unknown', items).completionPct, 0);
});
