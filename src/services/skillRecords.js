import { AVAILABLE_SKILLS } from '../data/skillsData.js';
const known = new Set(AVAILABLE_SKILLS.map(skill => skill.id));
const levels = new Set(['beginner', 'intermediate', 'advanced']);
export function normalizeSkillRecords(records) {
  const result = new Map();
  for (const record of Array.isArray(records) ? records : []) {
    const id = record?.id || record?.skill_id;
    if (!known.has(id)) continue;
    const level = record.level == null ? 'intermediate' : record.level;
    if (!levels.has(level)) continue;
    result.set(id, { id, level });
  }
  return [...result.values()];
}
