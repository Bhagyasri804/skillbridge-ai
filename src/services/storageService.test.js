import test from 'node:test';
import assert from 'node:assert/strict';
import { storageService } from './storageService.js';

test('local learning data recovers from invalid stored shapes', () => {
  const previous = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
  try {
    store.set('skillbridge_user_skills', 'null');
    const skills = storageService.getUserSkills();
    skills[0].level = 'broken';
    assert.equal(storageService.getUserSkills()[0].level, 'intermediate');
    store.set('skillbridge_roadmap_progress', '["a","a",null,4]');
    assert.deepEqual(storageService.getRoadmapProgress(), ['a']);
    assert.deepEqual(storageService.toggleRoadmapItem('a'), []);
    store.set('skillbridge_user_profile', '{"name":"Sam","bio":4}');
    assert.equal(storageService.getUserProfile().name, 'Sam');
    assert.equal(typeof storageService.getUserProfile().bio, 'string');
    assert.equal(storageService.resetAllData(), true);
    assert.equal(store.size, 0);
  } finally { globalThis.localStorage = previous; }
});
