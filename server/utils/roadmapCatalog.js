import { LEARNING_ROADMAPS } from '../../src/data/roadmapsData.js';

const checkpointCareers = new Map();
for (const [careerId, roadmap] of Object.entries(LEARNING_ROADMAPS)) {
  for (const phase of roadmap.phases) {
    for (const item of phase.items) {
      if (checkpointCareers.has(item.id)) throw new Error(`Duplicate checkpoint: ${item.id}`);
      checkpointCareers.set(item.id, careerId);
    }
  }
}

export function checkpointCareer(itemId) {
  return checkpointCareers.get(itemId) ?? null;
}
