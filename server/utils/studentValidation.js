import { CAREER_MAP, SKILL_MAP } from './careerEngine.js';
import { checkpointCareer } from './roadmapCatalog.js';

export function profileError(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'Profile must be an object.';
  const limits = { name: 120, college: 200, degree: 120, bio: 2000, graduationYear: 4 };
  for (const [field, max] of Object.entries(limits)) {
    if (body[field] !== undefined && (typeof body[field] !== 'string' || body[field].length > max)) {
      return `${field} must be text of at most ${max} characters.`;
    }
  }
  if (body.graduationYear && !/^\d{4}$/.test(body.graduationYear)) return 'Graduation year must have four digits.';
  if (body.shareWithRecruiters !== undefined && typeof body.shareWithRecruiters !== 'boolean') return 'Recruiter consent must be a boolean.';
  return null;
}

export function assessmentError(skills) {
  if (!Array.isArray(skills) || skills.length > SKILL_MAP.size) return 'Invalid skills list.';
  const seen = new Set();
  for (const skill of skills) {
    if (!skill || !SKILL_MAP.has(skill.id) || seen.has(skill.id)) return 'Skills must be known and unique.';
    if (!['beginner', 'intermediate', 'advanced'].includes(skill.level)) return 'Invalid skill level.';
    seen.add(skill.id);
  }
  return null;
}

export function roadmapError(itemId, careerId) {
  if (typeof itemId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(itemId)) return 'Invalid roadmap item ID.';
  const owner = checkpointCareer(itemId);
  if (!owner) return 'Unknown roadmap checkpoint.';
  if (careerId != null && owner !== careerId) return 'Checkpoint does not belong to this career.';
  return null;
}
